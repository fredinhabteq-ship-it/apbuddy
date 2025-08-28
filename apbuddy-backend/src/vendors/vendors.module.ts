import { Module } from '@nestjs/common';
import { VendorsService } from './vendors.service';
import { VendorsController } from './vendors.controller';
import { VendorMatrixService } from './vendor-matrix.service';
import { VendorMatrixController } from './vendor-matrix.controller';
import { VendorActivities } from '@/workflows/activities/vendor.activities';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { OutboxService } from '@/common/events/outbox.service';
import { PrismaModule } from '@/prisma/prisma.module';
import { EmailsModule } from '@/emails/emails.module';
import { JwtService } from '@nestjs/jwt';
import { CompanyModule } from '@/company/company.module';
import { VendorApproverGuard } from '@/common/guards/vendor-approver.guard';
import { VendorInviteCleanupService } from './vendor-invite-cleanup.service';
import { VendorInviteCleanupJob } from './vendor-invite-cleanup.job';
import { VendorPortalEventsService } from './vendor-portal-events.service';

@Module({
  imports: [PrismaModule, EmailsModule, CompanyModule],
  controllers: [VendorsController, VendorMatrixController],
  providers: [
    VendorsService,
    VendorMatrixService,
    VendorInviteCleanupService,
    VendorInviteCleanupJob,
    VendorPortalEventsService,
    OutboxService,
    DomainEventBus,
    VendorActivities,
    VendorApproverGuard,
    JwtService,
  ],
  exports: [
    VendorActivities,
    VendorsService,
    VendorMatrixService,
    VendorInviteCleanupService,
    VendorPortalEventsService,
  ],
})
export class VendorsModule {}
