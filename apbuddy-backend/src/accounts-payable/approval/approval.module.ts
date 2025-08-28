import { Module } from '@nestjs/common';
import { PrismaModule } from '@/prisma/prisma.module';
import { EmailsModule } from '@/emails/emails.module';
import { ApprovalController } from './approval.controller';
import { ApprovalService } from './approval.service';
import { VendorApprovalEngine } from '@/vendors/vendor-approval.engine';
import { PaymentApprovalEngine } from '@/payment/payment-approval.engine';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { OutboxService } from '@/common/events/outbox.service';
import { ApprovalActivities } from '@/workflows/activities/approval.activities';

@Module({
  imports: [PrismaModule, EmailsModule],
  controllers: [ApprovalController],
  providers: [
    OutboxService,
    DomainEventBus,
    ApprovalService,
    ApprovalActivities,
    VendorApprovalEngine,
    PaymentApprovalEngine,
  ],
  exports: [
    ApprovalService,
    ApprovalActivities,
    VendorApprovalEngine,
    PaymentApprovalEngine,
  ],
})
export class ApprovalModule {}
