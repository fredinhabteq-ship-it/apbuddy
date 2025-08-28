import { Injectable } from '@nestjs/common';
import { InvoiceMatchingStrategy } from '../strategy';

/**
 * One-way matching requires manual review for all invoices.
 */
@Injectable()
export class OneWayMatchingStrategy implements InvoiceMatchingStrategy {
  readonly type = 'ONE_WAY';

  async match(
    _invoiceItems: Array<{
      description: string;
      quantity: number;
      unitPrice: number;
      itemCode?: string;
    }>,
    _poItems?: Array<{
      description: string;
      quantity: number;
      unitPrice: number;
      itemCode?: string;
    }>,
    _rfItems?: Array<{ description: string; quantity: number }>,
    _toleranceType?: 'PERCENTAGE' | 'ABSOLUTE',
    _toleranceValue?: number,
  ): Promise<boolean> {
    // Always require manual review
    return false;
  }
}
