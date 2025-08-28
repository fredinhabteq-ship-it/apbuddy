/**
 * Invoice matching strategy interface.
 * Strategies encapsulate different matching algorithms based on company configuration.
 */
export interface InvoiceMatchingStrategy {
  /**
   * Strategy type identifier matching `MatchingType` enum values.
   */
  readonly type: string;

  /**
   * Determines whether the given invoice items match the purchase order and receiving files.
   * @param invoiceItems Array of invoice line items with fields: description, quantity, unitPrice, productCode?
   * @param poItems Optional array of purchase order items
   * @param rfItems Optional array of receiving file items
   * @param toleranceType Vendor tolerance type ('PERCENTAGE' or 'ABSOLUTE')
   * @param toleranceValue Vendor tolerance threshold value
   */
  match(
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
  ): Promise<boolean>;
}
