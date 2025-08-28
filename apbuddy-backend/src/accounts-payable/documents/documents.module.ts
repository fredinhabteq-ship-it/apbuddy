import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { InvoicesModule } from './invoices/invoices.module';
import { PurchaseOrdersModule } from './purchase-orders/purchase-orders.module';
import { ReceivingFilesModule } from './receiving-files/receiving-files.module';

@Module({
  imports: [
    InvoicesModule,
    PurchaseOrdersModule,
    DocumentsModule,
    ReceivingFilesModule,
  ],
  controllers: [DocumentsController],
  providers: [DocumentsService],
})
export class DocumentsModule {}
