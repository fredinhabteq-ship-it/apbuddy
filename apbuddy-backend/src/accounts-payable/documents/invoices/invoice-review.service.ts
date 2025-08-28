import { Injectable, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { ReviewInvoiceDto } from './dto/review-invoice.dto';

/**
 * Service handling manual invoice review updates.
 */
@Injectable()
export class InvoiceReviewService {
  constructor(private readonly prisma: PrismaService) {}

  async reviewInvoice(id: number, dto: ReviewInvoiceDto) {
    const existing = await this.prisma.invoice.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Invoice ${id} not found`);
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.invoice.update({
          where: { id },
          data: {
            invoiceNumber: dto.invoiceNumber,
            invoiceDate: new Date(dto.invoiceDate),
            purchaseOrderNumber: dto.purchaseOrderNumber,
            tax: dto.tax || 0,
            needsReview: false,
          },
        });
        await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
        const items = dto.lineItems.map((li) => ({
          invoiceId: id,
          productCode: li.sku,
          description: li.description,
          quantity: li.quantity,
          unitPrice: li.unitPrice,
          unitOfMeasure: li.unitOfMeasure,
          amount: li.quantity * li.unitPrice,
        }));
        await tx.invoiceItem.createMany({ data: items });
      });
    } catch (err) {
      throw new InternalServerErrorException('Failed to review invoice');
    }
    return { success: true };
  }
}
