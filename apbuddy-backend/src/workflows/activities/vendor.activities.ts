import { Injectable, Logger } from '@nestjs/common';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { PrismaService } from '@/prisma/prisma.service';
import { EmailsService } from '@/emails/emails.service';
import { TemporalClientService } from '@/temporal/temporal-client.service';

/**
 * Activities used by the VendorOnboardingWorkflow.
 * Validation steps are currently stubbed and simply log the call.
 */
@Injectable()
export class VendorActivities {
  private readonly logger = new Logger(VendorActivities.name);

  constructor(
    private readonly eventBus: DomainEventBus,
    private readonly prisma: PrismaService,
    private readonly emails: EmailsService,
    private readonly temporal: TemporalClientService,
  ) {}

  /** Perform OFAC screening for the vendor. */
  ofacCheck(companyId: number, vendorId: number): void {
    this.logger.log(`OFAC check for vendor ${vendorId} (company ${companyId})`);
    // TODO: integrate with real OFAC screening service
  }

  /** Validate Taxpayer Identification Number / Employer Identification Number. */
  validateTinEin(companyId: number, vendorId: number): void {
    this.logger.log(
      `TIN/EIN validation for vendor ${vendorId} (company ${companyId})`,
    );
    // TODO: implement real TIN/EIN validation
  }

  /** Verify ACH account details for the vendor. */
  verifyAch(companyId: number, vendorId: number): void {
    this.logger.log(
      `ACH verification for vendor ${vendorId} (company ${companyId})`,
    );
    // TODO: implement ACH verification
  }

  /**
   * Load vendor approval matrix and resolve approver user IDs.
   * Approver -> user relations are eagerly loaded to avoid extra lookups.
   */
  async getVendorMatrix(companyId: number): Promise<number[]> {
    const matrix = await this.prisma.vendorMatrix.findFirst({
      where: { companyId, isDefault: true },
      include: {
        approvers: {
          include: {
            approver: {
              include: { user: true },
            },
          },
        },
      },
    });
    if (!matrix) return [];
    return matrix.approvers.map((a: any) => a.userId);
  }

  /** Create VendorApproval rows */
  async createVendorApprovals(vendorId: number, approverIds: number[]) {
    const ids = approverIds.filter(Boolean);
    if (!ids.length) return;
    await this.prisma.vendorApproval.createMany({
      data: ids.map((id) => ({
        vendorId,
        approverId: id,
        status: 'Pending',
      })),
    });
  }

  /** Return IDs of all AP supervisors for a company */
  async getApSupervisorIds(companyId: number): Promise<number[]> {
    const rows = await this.prisma.companyUser.findMany({
      where: { companyId, role: 'APSupervisor' },
      select: { userId: true },
    });
    return rows.map((r) => r.userId);
  }

  /** Send notification to approver */
  async sendApprovalRequest(vendorId: number, approverId: number): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: approverId } });
    if (!user?.email) return;
    const subject = `Vendor ${vendorId} awaiting approval`;
    const text = `Please review vendor ${vendorId}.`;
    await this.emails.sendMail(user.email, subject, text);
  }

  /** Update VendorApproval row */
  async recordVendorApproval(vendorId: number, approverId: number, approved: boolean) {
    await this.prisma.vendorApproval.updateMany({
      where: { vendorId, approverId },
      data: { status: approved ? 'Approved' : 'Rejected', approvedAt: new Date() },
    });
  }

  /** Update vendor status */
  async setVendorStatus(vendorId: number, status: 'Approved' | 'Disabled') {
    await this.prisma.vendor.update({ where: { id: vendorId }, data: { status } });
  }

  /** Emit vendorApproved domain event. */
  emitVendorApproved(
    companyId: number,
    vendorId: number,
    context?: { userId?: number },
  ): void {
    this.eventBus.emit('vendorApproved', {
      companyId,
      vendorId,
      userId: context?.userId,
    });
  }

  /** Emit vendorDenied domain event. */
  emitVendorDenied(
    companyId: number,
    vendorId: number,
    context?: { userId?: number },
  ): void {
    this.eventBus.emit('vendorDenied', {
      companyId,
      vendorId,
      userId: context?.userId,
    });
  }

  /** Signal PendingContentWorkflow when vendor is approved */
  async signalPendingContentWorkflow(companyId: number, vendorId: number): Promise<void> {
    const wfId = `pending-${companyId}-${vendorId}`;
    await this.temporal.signalWithStart(wfId, {
      taskQueue: 'pending-content',
      workflowType: 'PendingContentWorkflow',
      args: [],
      signal: 'vendorApproved',
      signalArgs: [{ companyId, vendorId }],
    });
  }

}
