import { InvoiceDto } from './invoice.dto';

export interface InvoiceRepository {
  /**
   * Persists Document + Invoice + InvoiceItem entities.
   *
   * Should return the created invoice ID.
   */
  save(
    companyId: number,
    vendorId: number,
    gcsUri: string,
    dto: InvoiceDto,
  ): Promise<number>;
}
