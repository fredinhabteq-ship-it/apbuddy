export interface InvoiceLineItemDto {
  description: string;
  amount: number;
  quantity: number;
  unitPrice: number;
  unitOfMeasure?: string;
  productCode?: string;
  /**
   * Purchase order number associated with this line item, if provided
   */
  poNumber?: string;
}

export interface InvoiceDto {
  invoiceNumber: string;
  /** Original invoice number extracted before any normalization */
  rawInvoiceNumber?: string;
  /**
   * Header-level purchase order numbers detected (may be multiple)
   */
  purchaseOrderNumbers?: string[];
  /**
   * Primary purchase order number (first match) for backward compatibility
   */
  purchaseOrderNumber?: string;
  invoiceDate?: Date | null;
  dueDate?: Date | null;
  paymentTerms?: string;
  totalAmount: number;
  tax?: number;
  vendorName?: string;
  vendorTaxId?: string;
  items: InvoiceLineItemDto[];
}
