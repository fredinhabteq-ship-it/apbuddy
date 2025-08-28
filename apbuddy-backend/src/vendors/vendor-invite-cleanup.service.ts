import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';

/**
 * VendorInviteCleanupService deletes expired invite tokens that were never used.
 */
@Injectable()
export class VendorInviteCleanupService {
  constructor(private readonly prisma: PrismaService) {}

  async deleteExpiredTokens() {
    return this.prisma.vendorInviteToken.deleteMany({
      where: {
        usedAt: null,
        expiresAt: { lt: new Date() },
      },
    });
  }
}
