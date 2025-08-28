import { VendorActivities } from './vendor.activities';
import { PrismaService } from '@/prisma/prisma.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { EmailsService } from '@/emails/emails.service';

class MockPrisma {
  vendorMatrix = { findFirst: jest.fn() };
}

describe('VendorActivities.getVendorMatrix', () => {
  let activities: VendorActivities;
  let prisma: MockPrisma;

  beforeEach(() => {
    prisma = new MockPrisma();
    activities = new VendorActivities(
      {} as DomainEventBus,
      prisma as unknown as PrismaService,
      {} as EmailsService,
      {} as any,
    );
  });

  it('returns empty list when no matrix found', async () => {
    prisma.vendorMatrix.findFirst.mockResolvedValue(null);
    const ids = await activities.getVendorMatrix(5);
    expect(ids).toEqual([]);
  });

  it('returns userIds from matrix entries', async () => {
    prisma.vendorMatrix.findFirst.mockResolvedValue({
      approvers: [
        { userId: 1, approver: { user: { id: 1 } } },
        { userId: 2, approver: { user: { id: 2 } } },
      ],
    });
    const ids = await activities.getVendorMatrix(7);
    expect(prisma.vendorMatrix.findFirst).toHaveBeenCalledWith({
      where: { companyId: 7, isDefault: true },
      include: {
        approvers: {
          include: { approver: { include: { user: true } } },
        },
      },
    });
    expect(ids).toEqual([1, 2]);
  });
});
