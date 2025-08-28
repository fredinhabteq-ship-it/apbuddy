import { Injectable, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';

/**
 * Service to cancel invoices and reverse any matched quantities.
 */
@Injectable()
export class InvoiceCancellationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: DomainEventBus,
  ) {}

  async cancelInvoice(id: number) {
    const existing = await this.prisma.invoice.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Invoice ${id} not found`);
    try {
      await this.prisma.$transaction(async (tx) => {
        const consumptions = await tx.lineConsumption.findMany({
          where: { invoiceId: id, reversed: false },
        });
        for (const c of consumptions) {
          const qty = typeof c.consumedQuantity === 'number' ? c.consumedQuantity : Number(c.consumedQuantity);
          if (c.poItemId) {
            await tx.purchaseOrderItem.update({
              where: { id: c.poItemId },
              data: { matchedQuantity: { decrement: qty } },
            });
          }
          if (c.rfItemId) {
            await tx.receivingFileItem.update({
              where: { id: c.rfItemId },
              data: { matchedQuantity: { decrement: qty } },
            });
          }
        }
        await tx.lineConsumption.updateMany({
          where: { invoiceId: id, reversed: false },
          data: { reversed: true },
        });
        await tx.invoice.update({
          where: { id },
          data: { status: 'Rejected', needsReview: false },
        });
      });
    } catch (err) {
      throw new InternalServerErrorException('Failed to cancel invoice and reverse consumption');
    }
    this.eventBus.emit('invoiceDenied', { invoiceId: id });
    this.eventBus.emit('cancelInvoice', { invoiceId: id });
    return { success: true };
  }
}
