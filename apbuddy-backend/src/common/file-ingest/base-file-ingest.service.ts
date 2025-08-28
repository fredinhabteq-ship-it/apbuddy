import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { Storage } from '@google-cloud/storage';
import { parse } from 'csv-parse/sync';
import { PrismaService } from '@/prisma/prisma.service';
import { FileIngestStrategy } from './file-ingest.strategy';
import { FileMappingService } from './file-mapping.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
// Use a type-only import to avoid a runtime circular dependency between this
// service and VendorsService. At runtime the provider token is resolved via
// forwardRef(() => require('<path>').VendorsService).
import type { VendorsService } from '@/vendors/vendors.service';
import { FileType } from '@/core/file-type';
import * as promClient from 'prom-client';
import { trace, SpanStatusCode } from '@opentelemetry/api';

const filesIngestedTotal = new promClient.Counter({
  name: 'apbuddy_files_ingested_total',
  help: 'Total successfully ingested files',
  labelNames: ['company', 'category'],
});
const fileIngestFailures = new promClient.Counter({
  name: 'apbuddy_file_ingest_failures_total',
  help: 'Total file ingestion failures',
  labelNames: ['company', 'category', 'reason'],
});
const rowsNormalizedTotal = new promClient.Counter({
  name: 'apbuddy_rows_normalized_total',
  help: 'Rows successfully normalized and handed off for DB/strategy',
  labelNames: ['company', 'category'],
});

/**
 * Core service to handle GCS-based CSV ingestion and dispatch to specific strategies.
 */
@Injectable()
export class BaseFileIngestService {
  private readonly logger = new Logger(BaseFileIngestService.name);
  private readonly storage = new Storage();

  constructor(
    private readonly prisma: PrismaService,
    private readonly fileMappingService: FileMappingService,
    private readonly eventBus: DomainEventBus,
    @Inject(forwardRef(() =>
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      require('../../vendors/vendors.service').VendorsService,
    ))
    private readonly vendorsService: VendorsService,
    // Inject all available strategies
    @Inject('FILE_INGEST_STRATEGIES')
    private readonly strategies: FileIngestStrategy[],
  ) {}

  /**
   * Ingest a file with the given category from GCS (via Pub/Sub event).
   * Splits by vendor, creates Document entries, and delegates to the right strategy.
   */
  async ingest(
    companyId: number,
    category: string,
    gcsUri: string,
  ): Promise<void> {
    const span = trace
      .getTracer('file-ingest')
      .startSpan('file-ingest.ingest', {
        attributes: {
          'apbuddy.company_id': companyId,
          'apbuddy.category': category,
          'apbuddy.gcs_uri': gcsUri,
        },
      });

    // Find matching strategy
    const strategy = this.strategies.find((s) => s.fileType === category);
    if (!strategy) {
      this.logger.warn(`No ingest strategy for category '${category}'`);
      return;
    }
    // Download and parse
    const match = /^gs:\/\/([^\/]+)\/(.+)$/.exec(gcsUri);
    if (!match) {
      this.logger.error(`Invalid GCS URI: ${gcsUri}`);
      return;
    }
    const [, bucket, filePath] = match;
    let buffer: Buffer;
    try {
      [buffer] = await this.storage.bucket(bucket).file(filePath).download();
    } catch (err) {
      this.logger.error(`Failed to download file ${gcsUri}`, err);
      return;
    }
    let records: Record<string, string>[];
    try {
      records = parse(buffer.toString('utf-8'), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } catch (err) {
      this.logger.error(`Error parsing CSV: ${gcsUri}`, err);
      return;
    }
    if (!records.length) {
      this.logger.warn(`No data rows in CSV: ${gcsUri}`);
      return;
    }

    const mapRec = await this.fileMappingService.get(
      companyId,
      category as FileType,
    );
    const colMap: Record<string, string> = (mapRec?.mapping ||
      {}) as unknown as Record<string, string>;

    // Normalize keys
    const normalized = records.map((rec) => {
      const norm: Record<string, string> = {};
      for (const [k, v] of Object.entries(rec)) {
        norm[colMap[k] || k] = v;
      }
      return norm;
    });
    // Split by vendor external ID key
    const groups = new Map<string, Record<string, string>[]>();
    for (const rec of normalized) {
      const externalVendorId =
        rec['vendor_id'] ||
        rec['supplier_id'] ||
        rec['vendor_tax_id'] ||
        rec['supplier_tax_id'] ||
        rec['erp_vendor_id']; // Check both vendor_id and supplier_id
      if (!externalVendorId) {
        this.logger.warn(
          `Skipping record without a valid vendor identifier (vendor_id, supplier_id, vendor_tax_id, etc.): ${JSON.stringify(rec)}`,
        );
        continue;
      }
      if (!groups.has(externalVendorId)) {
        groups.set(externalVendorId, []);
      }
      groups.get(externalVendorId)!.push(rec);
    }
    // For each vendor group: upsert vendor, create Document, delegate
    for (const [erpId, recs] of groups.entries()) {
      // Upsert vendor by erpId
      let vendor = await this.prisma.vendor.findFirst({
        where: { companyId, erpId },
      });
      if (!vendor) {
        const vendorNameFromRec =
          recs[0]['vendor_name'] || recs[0]['supplier_name'] || erpId;
        const status =
          category === 'vendor_master_file' ? 'Approved' : 'Pending';
        vendor = await this.vendorsService.create({
          companyId,
          erpId,
          name: vendorNameFromRec,
          status,
        } as any);
        if (status === 'Pending') {
          this.eventBus.emit('vendorPending', {
            companyId,
            vendorId: vendor.id,
          });
        }
      }

      const doc = await this.prisma.document.create({
        data: {
          companyId,
          vendorId: vendor.id,
          filePath: gcsUri,
          fileMimeType: 'text/csv',
          fileType: category as FileType,
          status: 'Pending',
          metadata: { headers: Object.keys(records[0]), mapping: colMap },
        },
      });

      // Delegate to strategy
      try {
        await strategy.ingestRecords(companyId, vendor.id, doc.id, recs);
        // Mark document processed
        await this.prisma.document.update({
          where: { id: doc.id },
          data: { status: 'Processed' },
        });
        // Increment metrics
        filesIngestedTotal.inc({ company: String(companyId), category });
        span.setStatus({ code: SpanStatusCode.OK });
        span.end();
      } catch (err) {
        this.logger.error(`Strategy error for ${category}, doc ${doc.id}`, err);
        await this.prisma.document.update({
          where: { id: doc.id },
          data: { status: 'Error' },
        });
        fileIngestFailures.inc({
          company: String(companyId),
          category,
          reason: String(err?.message || 'unknown'),
        });
        span.setStatus({ code: SpanStatusCode.ERROR, message: String(err) });
        span.end();
      }
    }
  }

  isAlreadyProcessed(
    companyId: number,
    fileType: string,
    gcsUri: string,
  ): Promise<boolean> {
    return this.prisma.document
      .count({
        where: {
          companyId,
          fileType: fileType as FileType,
          filePath: gcsUri,
        },
      })
      .then((count) => count > 0);
  }
}
