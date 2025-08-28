import { VendorInviteCleanupService } from './vendor-invite-cleanup.service';
import { PrismaService } from '@/prisma/prisma.service';

describe('VendorInviteCleanupService', () => {
  let service: VendorInviteCleanupService;
  let prisma: { vendorInviteToken: { deleteMany: jest.Mock } };

  beforeEach(() => {
    prisma = { vendorInviteToken: { deleteMany: jest.fn() } };
    service = new VendorInviteCleanupService(prisma as unknown as PrismaService);
  });

  it('removes expired unused tokens', async () => {
    prisma.vendorInviteToken.deleteMany.mockResolvedValue({ count: 1 });
    const res = await service.deleteExpiredTokens();
    expect(prisma.vendorInviteToken.deleteMany).toHaveBeenCalledWith({
      where: { usedAt: null, expiresAt: { lt: expect.any(Date) } },
    });
    expect(res.count).toBe(1);
  });
});
