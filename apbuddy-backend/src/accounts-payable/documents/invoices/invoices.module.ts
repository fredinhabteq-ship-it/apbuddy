import { Module } from '@nestjs/common';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { InvoiceStreamService } from './invoice-stream.service';
import { InvoiceReviewService } from './invoice-review.service';
import { InvoiceCancellationService } from './invoice-cancellation.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { OutboxService } from '@/common/events/outbox.service';
import { EmailsModule } from '@/emails/emails.module';
import { CompanyModule } from '@/company/company.module';

@Module({
  imports: [EmailsModule, CompanyModule],
  controllers: [InvoicesController],
  providers: [
    InvoicesService,
    InvoiceReviewService,
    InvoiceCancellationService,
    InvoiceStreamService,
    // Domain events for cancellation, etc.
    OutboxService,
    DomainEventBus,
  ],
  exports: [InvoicesService, InvoiceStreamService],
})
export class InvoicesModule {}
