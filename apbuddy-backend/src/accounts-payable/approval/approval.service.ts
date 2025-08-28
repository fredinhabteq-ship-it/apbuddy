import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { EmailsService } from '@/emails/emails.service';
import { ConfigService } from '@nestjs/config';
import {
  ApprovalMode,
  ApprovalStatus,
  InvoiceStatus,
} from '@/generated/prisma';
import {
  ApprovalDecision,
  IApprovalEngine,
} from '@/common/approval/approval-engine.interface';

export interface ApprovalEntry {
  approverId: number;
  sequenceOrder?: number;
}

@Injectable()
export class ApprovalService implements IApprovalEngine {
  private readonly logger = new Logger(ApprovalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailsService: EmailsService,
    private readonly config: ConfigService,
  ) {}

  // Identifier used by generic approval controller/helpers
  readonly type = 'invoice' as const;

  /**
   * Load the default approval matrix and filter approvers by invoice amount.
   */
  async fetchMatrix(
    companyId: number,
    invoiceId: number,
  ): Promise<{ mode: ApprovalMode; entries: ApprovalEntry[] }> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
    });
    if (!invoice) {
      this.logger.error(`Invoice not found for approval: ${invoiceId}`);
      return { mode: ApprovalMode.SEQUENTIAL, entries: [] };
    }
    const amount = Number(invoice.totalAmount);
    let matrix = await this.prisma.invoiceApprovalMatrix.findFirst({
      where: { companyId, isDefault: true },
      include: {
        entries: { include: { approver: { include: { user: true } } } },
      },
    });
    if (!matrix) {
      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
      });
      if (company?.organizationId) {
        const orgCompany = await this.prisma.company.findFirst({
          where: {
            organizationId: company.organizationId,
            isOrganization: true,
          },
        });
        if (orgCompany) {
          matrix = await this.prisma.invoiceApprovalMatrix.findFirst({
            where: { companyId: orgCompany.id, isDefault: true },
            include: {
              entries: { include: { approver: { include: { user: true } } } },
            },
          });
        }
      }
    }
    if (!matrix) {
      this.logger.warn(`No approval matrix for company ${companyId}`);
      return { mode: ApprovalMode.SEQUENTIAL, entries: [] };
    }
    const eligible = matrix.entries
      .filter((e) => Number(e.clearance) >= amount)
      .sort((a, b) => (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0))
      .map((e) => ({
        approverId: e.approver.user.id,
        role: e.approver.role,
        sequenceOrder: e.sequenceOrder ?? undefined,
      }));

    // Segregation-of-duties: strip any SystemOperator-role approvers so the
    // automated matching account can never approve its own variances.
    const filtered = eligible.filter(
      (entry) => entry.role !== 'SystemOperator',
    );

    return {
      mode: matrix.mode,
      entries: filtered.map(({ approverId, sequenceOrder }) => ({
        approverId,
        sequenceOrder,
      })),
    };
  }

  /**
   * Persist Approval records for the invoice.
   */
  async createApprovals(
    companyId: number,
    invoiceId: number,
    amount?: number,
  ): Promise<void> {
    const { entries } = await this.fetchMatrix(companyId, invoiceId);
    if (!entries.length) return;
    await (this.prisma as any).invoiceApproval.createMany({
      data: entries.map((e) => ({
        invoiceId,
        approverId: e.approverId,
        sequenceOrder: e.sequenceOrder,
        status: ApprovalStatus.Pending,
      })),
    });
  }

  /**
   * Persist approver decision for an invoice.
   * For now only status update; upstream processors listen to outbox events
   * and continue the workflow.
   */
  async recordDecision(
    invoiceId: number,
    approverId: number,
    decision: ApprovalDecision,
    comment?: string,
  ): Promise<void> {
    await (this.prisma as any).invoiceApproval.updateMany({
      where: { invoiceId, approverId },
      data: {
        status: decision === 'approve' ? ApprovalStatus.Approved : ApprovalStatus.Rejected,
        approvedAt: new Date(),
        comment,
      } as any,
    });
  }

  /**
   * Send an approval request (e.g., via email) to the approver.
   */
  async sendApprovalRequest(
    invoiceId: number,
    approverId: number,
  ): Promise<void> {
    this.logger.log(
      `Requesting approval for invoice ${invoiceId} from user ${approverId}`,
    );
    // Lookup approver email
    const user = await this.prisma.user.findUnique({
      where: { id: approverId },
    });
    if (!user?.email) {
      this.logger.error(
        `Approver user not found or missing email: ${approverId}`,
      );
      return;
    }
    // Build approval link
    const baseUrl = this.config.get<string>('APP_BASE_URL', '');
    const link = `${baseUrl}/invoices/${invoiceId}/approvals/${approverId}/respond`;
    const subject = `Approval needed for invoice #${invoiceId}`;
    const text = `Hello,\n\nAn invoice (#${invoiceId}) requires your approval. Please review and respond using the following link:\n\n${link}\n\nThank you.`;
    try {
      await this.emailsService.sendMail(user.email, subject, text);
      this.logger.log(`Sent approval request to ${user.email}`);
    } catch (err) {
      this.logger.error(`Failed to send approval email to ${user.email}`, err);
    }
  }

  /* --------------------------------------------------------------------
   * Reminder & escalation utilities
   * ------------------------------------------------------------------ */

  /** Fetch reminder configuration for a company. Fallback to env/defaults. */
  async getReminderConfig(companyId: number): Promise<{
    reminderDelayMs: number;
    maxReminders: number;
    escalationDelayMs: number;
    autoAction: 'NONE' | 'APPROVE' | 'DENY';
  }> {
    // Try DB override
    const rows = await this.prisma.companyConfig.findMany({
      where: { companyId },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));

    const rd = Number(
      map.get('REMINDER_DELAY_MS') ||
        this.config.get('REMINDER_DELAY_MS', 3 * 24 * 60 * 60 * 1000),
    ); // default 3d
    const max = Number(
      map.get('MAX_REMINDERS') || this.config.get('MAX_REMINDERS', 2),
    );
    const esc = Number(
      map.get('ESCALATION_DELAY_MS') ||
        this.config.get('ESCALATION_DELAY_MS', 24 * 60 * 60 * 1000),
    ); // 1d
    const action: 'NONE' | 'APPROVE' | 'DENY' = (map.get('AUTO_ACTION') ||
      this.config.get('AUTO_ACTION', 'NONE')) as any;

    return {
      reminderDelayMs: rd,
      maxReminders: max,
      escalationDelayMs: esc,
      autoAction: action,
    };
  }

  /** Send reminder email */
  async sendReminder(
    invoiceId: number,
    approverId: number,
    attempt: number,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: approverId },
    });
    if (!user?.email) return;
    const subject = `Reminder: invoice #${invoiceId} awaiting your approval`;
    const text = `Hello,\n\nThis is reminder #${attempt} that invoice #${invoiceId} is awaiting your action.\nPlease log in to approve or reject.\n\nThank you.`;
    await this.emailsService.sendMail(user.email, subject, text);
  }

  /** Send escalation notice (to supervisor or generic) */
  async sendEscalation(invoiceId: number, approverId: number): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: approverId },
    });
    if (!user?.email) return;
    const subject = `Escalation: invoice #${invoiceId} auto-routed`;
    const text = `Invoice #${invoiceId} has been escalated after unanswered reminders.\n\nRegards.`;
    await this.emailsService.sendMail(user.email, subject, text);
  }

  /**
   * Record the approver's decision.
   */
  async recordApprovalResponse(
    invoiceId: number,
    approverId: number,
    approved: boolean,
  ): Promise<void> {
    await (this.prisma as any).invoiceApproval.updateMany({
      where: { invoiceId, approverId },
      data: {
        status: approved ? ApprovalStatus.Approved : ApprovalStatus.Rejected,
        approvedAt: new Date(),
      },
    });
  }

  /**
   * Finalize the invoice based on overall approval outcome.
   */
  async finalizeApproval(invoiceId: number, approved: boolean): Promise<void> {
    // On cancellation or overall rejection, mark any pending approvals as Rejected
    if (!approved) {
      await (this.prisma as any).invoiceApproval.updateMany({
        where: { invoiceId, status: ApprovalStatus.Pending },
        data: { status: ApprovalStatus.Rejected, approvedAt: new Date() },
      });
    }
    await this.prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: approved ? InvoiceStatus.Approved : InvoiceStatus.Rejected,
        needsReview: false,
      },
    });
  }
}
