import { Injectable, Logger } from '@nestjs/common';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { PrismaService } from '@/prisma/prisma.service';
import { EmailsService } from '@/emails/emails.service';

/**
 * Handles vendor portal events such as self-submitted profiles.
 * Currently notifies AP staff so they can review the submission.
 */
@Injectable()
export class VendorPortalEventsService {
  private readonly logger = new Logger(VendorPortalEventsService.name);

  constructor(
    private readonly bus: DomainEventBus,
    private readonly prisma: PrismaService,
    private readonly emails: EmailsService,
  ) {
    this.bus.on('vendorSelfSubmittedProfile', (payload) => {
      this.handleSelfSubmittedProfile(payload).catch((err) =>
        this.logger.error('Failed to process vendorSelfSubmittedProfile', err),
      );
    });
  }

  /** Notify AP staff when a vendor submits their profile. */
  async handleSelfSubmittedProfile(payload: {
    companyId: number;
    vendorId: number;
  }): Promise<void> {
    const staff = await this.prisma.companyUser.findMany({
      where: {
        companyId: payload.companyId,
        role: { in: ['APStaff', 'APSupervisor'] },
      },
      include: { user: true },
    });

    for (const member of staff) {
      const email = member.user?.email;
      if (!email) continue;
      await this.emails.sendMail(
        email,
        `Vendor ${payload.vendorId} submitted profile`,
        `Vendor ${payload.vendorId} has submitted their profile for review.`,
      );
    }

    this.logger.log(
      `Notified ${staff.length} staff for vendor ${payload.vendorId}`,
    );
  }
}
