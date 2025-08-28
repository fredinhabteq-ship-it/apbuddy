import { PaymentApprovalEngine } from '@/payment/payment-approval.engine';
import { PrismaService } from '@/prisma/prisma.service';
import { ApprovalStatus } from '@/generated/prisma';

describe('PaymentApprovalEngine', () => {
  let engine: PaymentApprovalEngine;
  let prisma: {
    paymentMatrix: { findFirst: jest.Mock };
    paymentApproval: { createMany: jest.Mock; updateMany: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      paymentMatrix: { findFirst: jest.fn() },
      paymentApproval: { createMany: jest.fn(), updateMany: jest.fn() },
    } as any;
    engine = new PaymentApprovalEngine(prisma as unknown as PrismaService);
    jest.clearAllMocks();
  });

  describe('createApprovals', () => {
    it('does nothing when no default matrix exists', async () => {
      prisma.paymentMatrix.findFirst.mockResolvedValue(null);
      await engine.createApprovals(1, 2, 1000);
      expect(prisma.paymentApproval.createMany).not.toHaveBeenCalled();
    });

    it('skips when no approvers meet clearance', async () => {
      prisma.paymentMatrix.findFirst.mockResolvedValue({
        approvers: [
          { clearance: 500, sequenceOrder: 1, approver: { userId: 3 } },
        ],
      });
      await engine.createApprovals(1, 2, 1000);
      expect(prisma.paymentApproval.createMany).not.toHaveBeenCalled();
    });

    it('creates approval rows for qualifying approvers', async () => {
      prisma.paymentMatrix.findFirst.mockResolvedValue({
        approvers: [
          { clearance: 1500, sequenceOrder: 2, approver: { userId: 4 } },
          { clearance: 1000, sequenceOrder: 1, approver: { userId: 5 } },
        ],
      });
      await engine.createApprovals(1, 7, 1000);
      expect(prisma.paymentApproval.createMany).toHaveBeenCalledWith({
        data: [
          {
            invoiceId: 7,
            approverId: 5,
            sequenceOrder: 1,
            status: ApprovalStatus.Pending,
          },
          {
            invoiceId: 7,
            approverId: 4,
            sequenceOrder: 2,
            status: ApprovalStatus.Pending,
          },
        ],
      });
    });
  });

  describe('recordDecision', () => {
    it('updates status to Approved', async () => {
      await engine.recordDecision(10, 2, 'approve', 'ok');
      expect(prisma.paymentApproval.updateMany).toHaveBeenCalledWith({
        where: { invoiceId: 10, approverId: 2 },
        data: {
          status: ApprovalStatus.Approved,
          approvedAt: expect.any(Date),
          comment: 'ok',
        },
      });
    });

    it('updates status to Rejected', async () => {
      await engine.recordDecision(11, 3, 'reject');
      expect(prisma.paymentApproval.updateMany).toHaveBeenCalledWith({
        where: { invoiceId: 11, approverId: 3 },
        data: {
          status: ApprovalStatus.Rejected,
          approvedAt: expect.any(Date),
          comment: undefined,
        },
      });
    });
  });
});
