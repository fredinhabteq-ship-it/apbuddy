import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InvoicesModule } from './documents/invoices/invoices.module';
import { PurchaseOrdersModule } from './documents/purchase-orders/purchase-orders.module';
import { DocumentsModule } from './documents/documents.module';
import { VendorsModule } from '@/vendors/vendors.module';
import { ApprovalModule } from './approval/approval.module';


@Module({
    imports: [InvoicesModule, PurchaseOrdersModule, DocumentsModule, VendorsModule, ApprovalModule],
    providers: [PrismaService],
    controllers: [],
    exports: [],
})
export class AccountsPayableModule {}
