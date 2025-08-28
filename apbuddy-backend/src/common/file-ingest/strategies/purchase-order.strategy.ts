import { Injectable, Logger } from '@nestjs/common';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { FileIngestStrategy } from '../file-ingest.strategy';
import { PrismaService } from '@/prisma/prisma.service';

/**
 * Strategy to ingest a single vendor's purchase-order file.
 */
@Injectable()
export class PurchaseOrderStrategy implements FileIngestStrategy {
  readonly fileType = 'purchase_order';
  private readonly logger = new Logger(PurchaseOrderStrategy.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: DomainEventBus,
  ) {}

  async ingestRecords(
    companyId: number,
    vendorId: number,
    documentId: number,
    records: Record<string, string>[],
  ): Promise<void> {
    const requiredHeaderFields = ['purchase_order_number'];
    const requiredItemFields = [
      'description',
      'quantity',
      'unit_price',
      'line_amount',
    ];

    if (!records.length) {
      this.logger.warn('No records provided for purchase_order ingestion.');
      return;
    }

    const firstRecordKeys = Object.keys(records[0]);
    const missingHeader = requiredHeaderFields.filter(
      (f) => !firstRecordKeys.includes(f),
    );
    if (missingHeader.length) {
      this.logger.error(
        `Missing required PO header fields for purchase_order: ${missingHeader.join(',')}`,
      );
      return;
    }
    const missingItem = requiredItemFields.filter(
      (f) => !firstRecordKeys.includes(f),
    );
    if (missingItem.length) {
      this.logger.error(
        `Missing required PO item fields for purchase_order: ${missingItem.join(',')}`,
      );
      return;
    }

    const groups = new Map<string, Record<string, string>[]>();
    for (const rec of records) {
      const poNum = rec['purchase_order_number']; // Use lowercase
      if (!poNum) {
        this.logger.warn(
          `Skipping record without purchase_order_number: ${JSON.stringify(rec)}`,
        );
        continue;
      }
      if (!groups.has(poNum)) groups.set(poNum, []);
      groups.get(poNum)!.push(rec);
    }

    for (const [poNum, items] of groups.entries()) {
      const total = items.reduce(
        (s, it) => s + (parseFloat(it['line_amount']) || 0),
        0,
      ); // Use lowercase 'line_amount'

      // Extract other header fields from the first item (assuming they are consistent for the same PO number)
      const firstItem = items[0];
      const purchaseOrderDate = firstItem['purchase_order_date']
        ? new Date(firstItem['purchase_order_date'])
        : new Date();
      const currency = firstItem['currency'];
      const paymentTerms = firstItem['payment_terms'];
      // ... extract other relevant header fields ...

      let po = await this.prisma.purchaseOrder.findFirst({
        where: { companyId, purchaseOrderNumber: poNum },
      });
      const poData = {
        companyId,
        vendorId,
        purchaseOrderNumber: poNum,
        totalAmount: total,
        status: 'Pending' as any,
        documentId,
        purchaseOrderDate,
        currency,
        paymentTerms,
        // ... map other extracted header fields ...
      };

      if (po) {
        await this.prisma.purchaseOrder.update({
          where: { id: po.id },
          data: poData,
        });
        await this.prisma.purchaseOrderItem.deleteMany({
          where: { purchaseOrderId: po.id },
        });
      } else {
        po = await this.prisma.purchaseOrder.create({ data: poData });
      }

      await this.prisma.purchaseOrderItem.createMany({
        data: items.map((it) => ({
          purchaseOrderId: po.id,
          description: it['description'], // Use lowercase
          quantity: parseFloat(it['quantity']) || 0, // Use lowercase
          amount: parseFloat(it['line_amount']) || 0, // Use lowercase
          subtotal: parseFloat(it['line_amount']) || 0, // Assuming subtotal is same as line_amount for now
          unitPrice: parseFloat(it['unit_price']) || 0, // Use lowercase
          unitOfMeasure: it['unit_of_measure'], // Use lowercase
          productCode: it['item_id'], // Map item_id to productCode
          lineNumber: it['line_number']
            ? parseInt(it['line_number'])
            : undefined,
          discount: it['discount'] ? parseFloat(it['discount']) : 0,
          taxRate: it['tax_rate'] ? parseFloat(it['tax_rate']) : 0,
          taxAmount: it['tax_amount'] ? parseFloat(it['tax_amount']) : 0,
          // ... map other item fields ...
        })),
      });

      this.logger.log(`PO ${poNum} upserted (${items.length} items)`);

      // Emit durable event for downstream matching workflows
      this.eventBus.emit('purchaseOrderImported', {
        companyId,
        purchaseOrderId: po.id,
        purchaseOrderNumber: poNum,
      });
    }
  }
}
