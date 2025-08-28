/* Common lightweight type definitions shared by the matching engine helper
 * modules. These duplicate only what is needed to avoid a heavy dependency on
 * Prisma client types (which would slow down compilation inside helpers).
 */

export interface LineItemLite {
  description: string;
  productCode?: string | null;
  quantity: number;
  unitPrice: number;
}

/**
 * Schedule-line / receipt-line abstraction used by the BlanketAllocator.  The
 * interface purposefully matches the subset of fields that the allocator
 * requires so we can pass either PurchaseOrderItem or ReceivingFileItem like
 * objects without caring about their exact origin.
 */
export interface SchedLine {
  id: number;
  description: string;
  productCode?: string | null;
  unitPrice: number;
  quantity: number; // ordered or received quantity
  matchedQuantity?: number | null; // already consumed quantity
  requiredDate?: Date | string | null; // PO required date or receipt date
}

export interface BlanketConsume {
  line: SchedLine;
  consumedQty: number;
}

export interface BlanketAllocResult {
  consumed: BlanketConsume[];
  qtyMatched: number;
  priceVariance: boolean;
  violatedLine?: SchedLine;
  qtyRemainingNeed: number; // >0 if still unmet after allocation
}

// ─────────────────────────────────────────────────────────────────────
// DTO Interfaces used by MatchingProcessor
// ---------------------------------------------------------------------

export interface InvoiceItemDto extends LineItemLite {
  id: number;
}

export interface PoItemDto extends SchedLine {
  purchaseOrderId: number;
}

export interface RfItemDto extends SchedLine {
  receivingFileId: number;
}
