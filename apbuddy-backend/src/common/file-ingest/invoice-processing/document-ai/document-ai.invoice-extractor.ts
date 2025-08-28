import { Injectable, Logger, Inject } from '@nestjs/common';
import { DocumentProcessorServiceClient } from '@google-cloud/documentai';
import { ConfigService } from '@nestjs/config';
import { InvoiceDto, InvoiceLineItemDto } from '../invoice.dto';
import { InvoiceExtractor } from '../invoice-extractor.interface';
import { FieldMapper } from '../field-mapper.util';

@Injectable()
export class DocumentAiInvoiceExtractor implements InvoiceExtractor {
  private readonly logger = new Logger(DocumentAiInvoiceExtractor.name);

  constructor(
    @Inject('DOC_AI_CLIENT')
    private readonly client: DocumentProcessorServiceClient,
    private readonly configService: ConfigService,
  ) {}

  private get processorName(): string {
    return this.configService.get<string>('GCP_DOC_AI_PROCESSOR') ?? '';
  }

  /**
   * Calls Document AI invoice processor and converts the response into canonical InvoiceDto.
   */
  async extract(gcsUri: string): Promise<InvoiceDto> {
    if (!this.processorName) {
      throw new Error('GCP_DOC_AI_PROCESSOR is not configured');
    }

    const [result] = await this.client.processDocument({
      name: this.processorName,
      gcsDocument: { gcsUri, mimeType: 'application/pdf' },
    });

    const doc = result.document as any;
    if (!doc?.entities) throw new Error('Document AI returned no entities');

    const entities: any[] = doc.entities;

    // Map first occurrence of each canonical field
    const canonical: Record<string, string> = {};
    for (const ent of entities) {
      const canon =
        FieldMapper.toCanonical(ent.type || '') || ent.type?.toLowerCase();
      if (!canon) continue;
      const value = ent.mentionText || ent.normalizedValue?.text || '';
      if (value && !canonical[canon]) canonical[canon] = value;
    }

    const str = (key: string) => canonical[key] || '';
    const num = (key: string) =>
      parseFloat((str(key) || '').replace(/[^\d.]/g, '')) || 0;

    // Collect all purchase_order mentions (header and line-item)
    const poRaw = entities
      .filter((e) => e.type && e.type.toLowerCase().endsWith('purchase_order'))
      .map((e) => (e.mentionText || e.normalizedValue?.text || '').trim())
      .filter((v) => v);
    const purchaseOrderNumbers = Array.from(new Set(poRaw));
    const invoice: InvoiceDto = {
      invoiceNumber: str('invoice_id'),
      purchaseOrderNumbers,
      purchaseOrderNumber:
        purchaseOrderNumbers[0] || str('purchase_order_number'),
      paymentTerms: str('payment_terms'),
      invoiceDate: this.parseDate(str('invoice_date')),
      dueDate: this.parseDate(str('due_date')),
      totalAmount: num('total_amount'),
      tax: num('total_tax_amount'),
      vendorName: str('vendor_name'),
      vendorTaxId: str('vendor_tax_id'),
      items: this.extractLineItems(entities),
    };

    return invoice;
  }

  /** Convert entity list into InvoiceLineItemDto[] */
  private extractLineItems(entities: any[]): InvoiceLineItemDto[] {
    const lineItemEntities = entities.filter(
      (e) => (e.type || '').toLowerCase() === 'line_item',
    );
    const items: InvoiceLineItemDto[] = [];
    for (const entity of lineItemEntities) {
      let description = '';
      let amount = 0;
      let quantity = 0;
      let unitPrice = 0;
      let unitOfMeasure = '';
      let productCode = '';
      let poNumber = '';

      for (const prop of entity.properties || []) {
        const type = (prop.type || '').toLowerCase();
        const value = prop.mentionText || prop.normalizedValue?.text || '';

        if (type === 'line_item/description') description = value;
        else if (type === 'line_item/amount') amount = this.parseNumber(value);
        else if (type === 'line_item/quantity')
          quantity = this.parseNumber(value);
        else if (type === 'line_item/unit_price')
          unitPrice = this.parseNumber(value);
        else if (
          type === 'line_item/unit' ||
          type === 'line_item/unit_of_measure'
        )
          unitOfMeasure = value;
        else if (type === 'line_item/product_code') productCode = value;
        else if (type === 'line_item/purchase_order') poNumber = value;
      }

      if (description || amount || productCode) {
        items.push({
          description,
          amount,
          quantity,
          unitPrice,
          unitOfMeasure,
          productCode,
          poNumber,
        });
      }
    }
    return items;
  }

  private parseNumber(value: string): number {
    const n = parseFloat((value || '').replace(/[^\d.]/g, ''));
    return isNaN(n) ? 0 : n;
  }

  private parseDate(text: string): Date | null {
    const d = new Date(text);
    return isNaN(d.getTime()) ? null : d;
  }
}
