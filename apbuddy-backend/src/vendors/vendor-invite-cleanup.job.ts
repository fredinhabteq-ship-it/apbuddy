import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { VendorInviteCleanupService } from './vendor-invite-cleanup.service';

/**
 * Periodically deletes unused expired vendor invite tokens.
 */
@Injectable()
export class VendorInviteCleanupJob {
  private readonly logger = new Logger(VendorInviteCleanupJob.name);

  constructor(private readonly svc: VendorInviteCleanupService) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleCron() {
    try {
      const result = await this.svc.deleteExpiredTokens();
      this.logger.log(`Deleted ${result.count} expired vendor invite tokens`);
    } catch (err) {
      this.logger.error('Failed to cleanup vendor invite tokens', err);
    }
  }
}
