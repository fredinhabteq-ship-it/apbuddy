import { Injectable, Logger } from '@nestjs/common';
import { FileIngestStrategy } from '../file-ingest.strategy';
import { PrismaService } from '@/prisma/prisma.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { vendorEvents } from '@/common/events/vendor-events';
import { FIELD_SYNONYMS } from '@/common/file-ingest/field-synonyms'; // Import FIELD_SYNONYMS

@Injectable()
export class VendorMasterFileStrategy implements FileIngestStrategy {
  readonly fileType = 'vendor_master_file';
  private readonly logger = new Logger(VendorMasterFileStrategy.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: DomainEventBus,
  ) {}

  // Helper method to get field value considering canonical names and synonyms
  private getFieldValue(
    record: Record<string, string>,
    targetCanonicalFieldName: string, // The canonical field name we are trying to find
  ): string | undefined {
    const normalizedTargetCanonical = targetCanonicalFieldName.toLowerCase();

    // Create a map of normalized record keys to their original keys for efficient access
    const normalizedRecordKeys = new Map<string, string>();
    for (const key in record) {
      normalizedRecordKeys.set(key.toLowerCase(), key);
    }

    // 1. Check if the target canonical field name (case-insensitive) exists as a key in the record
    if (normalizedRecordKeys.has(normalizedTargetCanonical)) {
      return record[normalizedRecordKeys.get(normalizedTargetCanonical)!];
    }

    // 2. Check if any synonym of the target canonical field name (case-insensitive) exists as a key
    const synonyms = FIELD_SYNONYMS[normalizedTargetCanonical]; // FIELD_SYNONYMS keys are already lowercase
    if (synonyms) {
      for (const synonym of synonyms) {
        const normalizedSynonym = synonym.toLowerCase();
        if (normalizedRecordKeys.has(normalizedSynonym)) {
          return record[normalizedRecordKeys.get(normalizedSynonym)!];
        }
      }
    }

    return undefined;
  }

  // Map CSV-provided status to system enum
  private normalizeCsvVendorStatus(
    input: string | undefined | null,
  ): 'Approved' | 'Pending' | 'Disabled' {
    if (!input) return 'Approved';
    const norm = input.trim().toLowerCase();
    if (norm === 'active' || norm === 'approved') return 'Approved';
    if (norm === 'on hold' || norm === 'pending' || norm === 'hold')
      return 'Pending';
    if (norm === 'inactive' || norm === 'disabled') return 'Disabled';
    return 'Approved'; // Default trusted
  }

  async ingestRecords(
    companyId: number,
    vendorId: number,
    documentId: number,
    records: Record<string, string>[],
  ): Promise<void> {
    if (!records.length) {
      this.logger.warn('No records provided for vendor_master_file ingestion.');
      return;
    }

    // All records in this batch pertain to the same vendor (grouped by erpId).
    const firstRecord = records[0];
    // Use getFieldValue for erpId and vendorName
    const erpId =
      this.getFieldValue(firstRecord, 'vendor_id') ||
      this.getFieldValue(firstRecord, 'erp_vendor_id') || // Explicitly check erp_vendor_id if not a synonym
      '';
    const vendorName = this.getFieldValue(firstRecord, 'vendor_name') || erpId;

    // Fetch the vendor by ID (should exist, created upstream) or by ERP ID as fallback.
    let vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
    });
    if (!vendor) {
      vendor = await this.prisma.vendor.findFirst({
        where: { companyId, erpId: erpId },
      });
    }

    // Normalize CSV status
    const csvStatus = this.getFieldValue(firstRecord, 'vendor_status');
    const parsedStatus = this.normalizeCsvVendorStatus(csvStatus);
    if (!vendor) {
      vendor = await this.prisma.vendor.create({
        data: {
          companyId,
          erpId: erpId,
          name: vendorName,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          status: parsedStatus as any,
          email: this.getFieldValue(firstRecord, 'email') ?? undefined,
          country: this.getFieldValue(firstRecord, 'country') ?? undefined,
          administrativeArea:
            this.getFieldValue(firstRecord, 'administrative_area') ?? undefined,
          locality: this.getFieldValue(firstRecord, 'locality') ?? undefined,
          postalCode:
            this.getFieldValue(firstRecord, 'postal_code') ?? undefined,
        },
      });
      this.logger.log(
        `Created new vendor ${vendor.erpId} (${vendor.name}) with status ${parsedStatus} from ERP/CSV file.`,
      );
    } else {
      // At this point, vendor is guaranteed to be non-null (type Vendor).
      // Create a new const with the narrowed type for stable type inference in function signatures.
      const existingVendor = vendor;
      // Update existing vendor fields from the CSV (if changed or newly provided)
      const updates: Record<string, any> = {};
      if (vendorName && vendorName !== existingVendor.name) {
        updates.name = vendorName;
      }
      const updateFieldIfChanged = (
        vendorModelKey: keyof typeof existingVendor,
        csvSourceKey: string,
      ) => {
        const csvValue = this.getFieldValue(firstRecord, csvSourceKey);
        if (
          typeof csvValue !== 'undefined' &&
          (csvValue ?? '') !== (existingVendor[vendorModelKey] ?? '') &&
          csvValue !== ''
        ) {
          updates[vendorModelKey] = csvValue;
        }
      };
      updateFieldIfChanged('email', 'email');
      updateFieldIfChanged('country', 'country');
      updateFieldIfChanged('administrativeArea', 'administrative_area');
      updateFieldIfChanged('locality', 'locality');
      updateFieldIfChanged('postalCode', 'postal_code');
      // Also update status from CSV if changed
      if (parsedStatus !== existingVendor.status) {
        updates.status = parsedStatus;
        this.logger.log(
          `Vendor ${existingVendor.erpId} (${existingVendor.name}) status changed from ${existingVendor.status} → ${parsedStatus}`,
        );
      }
      if (Object.keys(updates).length) {
        vendor = await this.prisma.vendor.update({
          where: { id: existingVendor.id },
          data: updates,
        });
        this.logger.log(
          `Updated vendor ${vendor.erpId} details from vendor master file.`,
        );
      } else {
        vendor = await this.prisma.vendor.findUnique({
          where: { id: vendor.id },
        });
      }
    }

    if (!vendor) {
      this.logger.error(
        `Vendor with ID ${vendorId} not found after processing vendor master file.`,
      );
      return;
    }
    this.logger.log(
      `Processing vendor master file for vendor ${vendor.erpId} (${vendor.name})...`,
    );

    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
      select: { filePath: true },
    });
    const gcsUri = document?.filePath;

    // At this point, `vendor` is up-to-date with the CSV info (or refetched). Now handle status-based events:
    // Handle events for new vendor status
    const payload = { companyId, vendorId: vendor.id, documentId, gcsUri };
    if (vendor.status === 'Approved') {
      this.eventBus.emit('vendorApproved', payload);
      vendorEvents.emit('vendorApproved', payload);
      this.logger.log(
        `Emitted vendorApproved event for vendor ${vendor.erpId} (company ${companyId}).`,
      );
    } else if (vendor.status === 'Disabled') {
      this.eventBus.emit('vendorDenied', payload);
      vendorEvents.emit('vendorDenied', payload);
      this.logger.log(
        `Emitted vendorDenied event for vendor ${vendor.erpId} (company ${companyId}).`,
      );
    } else if (vendor.status === 'Pending') {
      // Remains pending, do NOT emit workflows/events; content waits.
      this.logger.log(
        `Vendor ${vendor.erpId} (company ${companyId}) is Pending; no workflows triggered.`,
      );
    }

    // **Note:** The Document for this vendor master file will be marked as 'Processed' by the BaseFileIngestService
    // after this method completes successfully. Any other Documents for this vendor will remain 'Pending' if the vendor is Pending,
    // or will be reprocessed/archived if the vendor was Approved/Denied (triggered by the above events).
  }
}
