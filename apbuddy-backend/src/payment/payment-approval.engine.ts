import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { ApprovalStatus } from '@/generated/prisma';
import {
  IApprovalEngine,
  ApprovalDecision,
} from '@/common/approval/approval-engine.interface';

@Injectable()
export class PaymentApprovalEngine implements IApprovalEngine {
  readonly type = 'payment' as const;
  private readonly logger = new Logger(PaymentApprovalEngine.name);

  constructor(private readonly prisma: PrismaService) {}

  async createApprovals(
    companyId: number,
    paymentId: number,
    amount: number,
  ): Promise<void> {
    // Load default payment matrix
    const matrix = await this.prisma.paymentMatrix.findFirst({
      where: { companyId, isDefault: true },
      include: {
        approvers: {
          include: {
            approver: { include: { user: true } },
          },
        },
      },
    });
    if (!matrix) return;

    const entries = matrix.approvers
      .filter((e) => Number(e.clearance) >= amount)
      .sort((a, b) => (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0));

    if (!entries.length) return;

    await this.prisma.paymentApproval.createMany({
      data: entries.map((e) => ({
        invoiceId: paymentId, // TODO: adapt when PaymentApproval relates to Payment entity
        approverId: e.approver.userId,
        sequenceOrder: e.sequenceOrder,
        status: ApprovalStatus.Pending,
      })),
    });
  }

  async recordDecision(
    paymentId: number,
    approverId: number,
    decision: ApprovalDecision,
    comment?: string,
  ): Promise<void> {
    await this.prisma.paymentApproval.updateMany({
      where: { invoiceId: paymentId, approverId },
      data: {
        status: decision === 'approve' ? ApprovalStatus.Approved : ApprovalStatus.Rejected,
        approvedAt: new Date(),
        comment,
      },
    });
  }
}
