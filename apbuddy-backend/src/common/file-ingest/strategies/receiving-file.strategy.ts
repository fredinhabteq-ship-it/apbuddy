import { Injectable, Logger } from '@nestjs/common';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { FileIngestStrategy } from '../file-ingest.strategy';
import { PrismaService } from '@/prisma/prisma.service';

/**
 * Strategy to ingest a single vendor's receiving-file CSV (inventory received).
 * Expects records normalized to canonical fields via FileMapping.
 */
@Injectable()
export class ReceivingFileStrategy implements FileIngestStrategy {
  readonly fileType = 'receiving_file';
  private readonly logger = new Logger(ReceivingFileStrategy.name);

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
    if (!records.length) {
      this.logger.warn('No records provided for receiving_file ingestion.');
      return;
    }
    // Validate required canonical fields
    const required = [
      'purchase_order_number',
      'description',
      'quantity_received',
      'unit_of_measure',
      'line_total_amount',
    ];
    const headers = Object.keys(records[0]);
    const missing = required.filter((f) => !headers.includes(f));
    if (missing.length) {
      this.logger.error(
        `Missing required fields for receiving_file ingestion: ${missing.join(', ')}`,
      );
      return;
    }
    // Group records by purchase order number
    const groups = new Map<string, Record<string, string>[]>();
    for (const rec of records) {
      const poNum = rec['purchase_order_number'];
      if (!poNum) {
        this.logger.warn(
          `Skipping record without purchase_order_number: ${JSON.stringify(rec)}`,
        );
        continue;
      }
      if (!groups.has(poNum)) {
        groups.set(poNum, []);
      }
      groups.get(poNum)!.push(rec);
    }
    // Process each purchase order group
    for (const [poNum, recs] of groups.entries()) {
      const first = recs[0];
      // Find existing purchase order
      const po = await this.prisma.purchaseOrder.findFirst({
        where: { companyId, vendorId, purchaseOrderNumber: poNum },
      });
      // Extract header-level values
      const receiptNumber = first['receipt_number'];
      const receiptDate = first['receipt_date']
        ? new Date(first['receipt_date'])
        : undefined;
      const postingDate = first['posting_date']
        ? new Date(first['posting_date'])
        : undefined;
      const vendorName = first['vendor_name'];
      const vendorLocation = first['vendor_location'];
      const receivingOrganization = first['receiving_organization'];
      const shipToLocation = first['ship_to_location'];
      const receivedBy = first['received_by'];
      const receiptType = first['receipt_type'];
      const receiptStatus = first['receipt_status'];
      const packingSlipNumber = first['packing_slip_number'];
      const billOfLadingNumber = first['bill_of_lading_number'];
      const carrier = first['carrier'];
      const carrierTrackingNumber = first['carrier_tracking_number'];
      const headerComments = first['header_comments'];
      const headerAttachments = first['header_attachments']
        ? JSON.parse(first['header_attachments'])
        : undefined;
      // Create ReceivingFile record
      const rf = await this.prisma.receivingFile.create({
        data: {
          companyId,
          vendorId,
          documentId,
          purchaseOrderNumber: poNum,
          purchaseOrderId: po?.id,
          receiptNumber,
          receiptDate,
          postingDate,
          vendorName,
          vendorLocation,
          receivingOrganization,
          shipToLocation,
          receivedBy,
          receiptType,
          receiptStatus,
          packingSlipNumber,
          billOfLadingNumber,
          carrier,
          carrierTrackingNumber,
          headerComments,
          headerAttachments,
          status: 'Pending',
        },
      });

      // Emit durable event
      this.eventBus.emit('receivingFileImported', {
        companyId,
        receivingFileId: rf.id,
        purchaseOrderNumber: poNum,
      });

      // Assemble and insert item records
      const items = recs.map((r) => ({
        receivingFileId: rf.id,
        poLineNumber: r['po_line_number']
          ? parseInt(r['po_line_number'])
          : undefined,
        description: r['description'],
        quantity: parseFloat(r['quantity_received']) || 0,
        acceptedQuantity: r['accepted_quantity']
          ? parseFloat(r['accepted_quantity'])
          : undefined,
        rejectedQuantity: r['rejected_quantity']
          ? parseFloat(r['rejected_quantity'])
          : undefined,
        rejectionReason: r['rejection_reason'],
        inspectionRequired: r['inspection_required'] === 'true',
        inspectionStatus: r['inspection_status'],
        unitOfMeasure: r['unit_of_measure'],
        serialNumbers: r['serial_numbers']
          ? JSON.parse(r['serial_numbers'])
          : undefined,
        lotNumber: r['lot_number'],
        expirationDate: r['expiration_date']
          ? new Date(r['expiration_date'])
          : undefined,
        conditionCode: r['condition_code'],
        deliverTo: r['deliver_to'],
        storageLocation: r['storage_location'],
        unitPrice: r['unit_price'] ? parseFloat(r['unit_price']) : undefined,
        amount: parseFloat(r['line_total_amount']) || 0,
        lineStatus: r['line_status'],
        lineComments: r['line_comments'],
        lineAttachments: r['line_attachments']
          ? JSON.parse(r['line_attachments'])
          : undefined,
      }));
      if (items.length) {
        await this.prisma.receivingFileItem.createMany({ data: items });
      }
      this.logger.log(
        `Upserted receiving_file for PO ${poNum} (${items.length} items)`,
      );
    }
  }
}
