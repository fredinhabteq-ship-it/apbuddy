import { InvoiceDto } from './invoice.dto';

export interface InvoiceExtractor {
  /**
   * Fetches and extracts an invoice from the given GCS URI into a canonical DTO.
   * @param gcsUri GCS URI of the PDF to process
   */
  extract(gcsUri: string): Promise<InvoiceDto>;
}
