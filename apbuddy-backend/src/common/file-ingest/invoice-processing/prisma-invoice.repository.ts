import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { InvoiceRepository } from './invoice-repository.interface';
import { InvoiceDto } from './invoice.dto';

@Injectable()
export class PrismaInvoiceRepository implements InvoiceRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(
    companyId: number,
    vendorId: number,
    gcsUri: string,
    dto: InvoiceDto,
  ): Promise<number> {
    const document = await this.prisma.document.create({
      data: {
        companyId,
        vendorId,
        filePath: gcsUri,
        fileMimeType: 'application/pdf',
        fileType: 'invoice',
      },
    });

    // Create invoice header and items
    const invoice = await this.prisma.invoice.create({
      data: {
        companyId,
        vendorId,
        documentId: document.id,
        invoiceNumber: dto.invoiceNumber,
        rawInvoiceNumber: dto.rawInvoiceNumber,
        purchaseOrderNumber: dto.purchaseOrderNumber,
        paymentTerms: dto.paymentTerms ?? '',
        dueDate: dto.dueDate ?? new Date(),
        invoiceDate: dto.invoiceDate ?? new Date(),
        tax: dto.tax ?? 0,
        totalAmount: dto.totalAmount,
        status: 'Pending',
        fraudFlagged: false,
        needsReview: false,
        items: {
          create: dto.items.map((item) => ({
            description: item.description,
            amount: item.amount,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            productCode: item.productCode,
            unitOfMeasure: item.unitOfMeasure ?? 'unit',
          })),
        },
      },
    });
    // Link any detected purchase orders to this invoice (many-to-many)
    if (dto.purchaseOrderNumbers && dto.purchaseOrderNumbers.length) {
      for (const poNum of dto.purchaseOrderNumbers) {
        // Attempt to find the existing PurchaseOrder record
        // Lookup internal PO record by company and PO number
        const po = await this.prisma.purchaseOrder.findFirst({
          where: { companyId, purchaseOrderNumber: poNum },
        });
        if (po) {
          await this.prisma.invoicePurchaseOrder.create({
            data: { invoiceId: invoice.id, purchaseOrderId: po.id },
          });
        }
      }
    }

    return invoice.id;
  }
}
