import { Injectable, Logger } from '@nestjs/common';
import { InvoiceMatchingStrategy } from '../strategy';
import { LineItemMatchingEngine, LineItem } from '../line-item-matching.engine';

/**
 * Three-way matching: invoice vs PO vs ReceivingFile.
 * Leverages TwoWayMatchingStrategy for PO matching, then checks ReceivingFile items with tolerances.
 */
@Injectable()
export class ThreeWayMatchingStrategy implements InvoiceMatchingStrategy {
  readonly type = 'THREE_WAY';
  private readonly logger = new Logger(ThreeWayMatchingStrategy.name);
  constructor(private readonly engine: LineItemMatchingEngine) {}

  async match(
    invoiceItems: Array<{
      description: string;
      quantity: number;
      unitPrice: number;
      productCode?: string;
    }>,
    poItems?: Array<{
      description: string;
      quantity: number;
      unitPrice: number;
      productCode?: string;
    }>,
    rfItems?: Array<{ description: string; quantity: number }>,
    toleranceType?: 'PERCENTAGE' | 'ABSOLUTE',
    toleranceValue?: number,
    companyId?: number,
  ): Promise<boolean> {
    if (!poItems) {
      this.logger.warn('Three-way matching requires purchase order items');
      return false;
    }
    if (!rfItems) {
      this.logger.warn('Three-way matching requires receiving-file items');
      return false;
    }
    const invLines: LineItem[] = invoiceItems.map((i) => ({
      description: i.description,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      productCode: i.productCode,
    }));
    const poLines: LineItem[] = poItems.map((p) => ({
      description: p.description,
      quantity: p.quantity,
      unitPrice: p.unitPrice,
      productCode: p.productCode,
    }));
    const rfLines: LineItem[] = rfItems.map((r) => ({
      description: r.description,
      quantity: r.quantity,
      unitPrice: 0,
    }));
    return this.engine.matchAll(
      invLines,
      poLines,
      rfLines,
      3,
      companyId,
      undefined,
    );
  }
}
