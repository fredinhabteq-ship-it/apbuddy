import { FileType } from '@/core/file-type';

/**
 * Interface for file ingestion strategies.
 * Each strategy handles domain-specific upserts for a given file category and vendor.
 */
export interface FileIngestStrategy {
  /**
   * The file category this strategy handles (e.g., 'purchase_order').
   */
  readonly fileType: FileType;

  /**
   * Ingest parsed and normalized records for a specific vendor.
   * @param companyId The client company ID
   * @param vendorId The database ID of the vendor record
   * @param documentId The ID of the Document row created for this file
   * @param records The array of normalized records (keys are canonical field names)
   */
  ingestRecords(
    companyId: number,
    vendorId: number,
    documentId: number,
    records: Record<string, string>[],
  ): Promise<void>;
}
