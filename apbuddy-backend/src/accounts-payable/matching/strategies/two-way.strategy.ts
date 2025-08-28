import { Injectable, Logger } from '@nestjs/common';
import { InvoiceMatchingStrategy } from '../strategy';
import { LineItemMatchingEngine, LineItem } from '../line-item-matching.engine';

/**
 * Two-way matching: invoice items vs. purchase order items only.
 * Uses productCode exact match if available, otherwise fuzzy description with tolerances.
 */
@Injectable()
export class TwoWayMatchingStrategy implements InvoiceMatchingStrategy {
  readonly type = 'TWO_WAY';
  private readonly logger = new Logger(TwoWayMatchingStrategy.name);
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
    _rfItems?: Array<{ description: string; quantity: number }>,
    toleranceType?: 'PERCENTAGE' | 'ABSOLUTE',
    toleranceValue?: number,
    companyId?: number,
  ): Promise<boolean> {
    if (!poItems) {
      this.logger.warn('Two-way matching requires purchase order items');
      return false;
    }
    // Transform to LineItem arrays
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
    // Delegate to engine: level 2 match
    return this.engine.matchAll(
      invLines,
      poLines,
      undefined,
      2,
      companyId,
      undefined,
    );
  }
}
