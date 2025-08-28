import { BlanketAllocResult, SchedLine, BlanketConsume } from './types';

export interface BlanketAllocOpts {
  /** Schedule/receipt lines available for allocation (same SKU/description). */
  lines: SchedLine[];
  /** Quantity still needed to satisfy the invoice line. */
  qtyNeeded: number;
  /**
   * Optional price-tolerance checker.  Should return true when the invoice
   * price is within tolerance for the schedule line; false when it violates
   * policy and should stop the allocation loop.
   */
  priceCheck?: (line: SchedLine) => boolean;
  /**
   * Callback invoked after each consumption so the caller can update in-memory
   * tracking structures (remaining quantities, used-set, etc.).
   */
  onConsume?: (line: SchedLine, qty: number) => void;
}

/**
 * BlanketAllocator – draw down multiple schedule/receipt lines in earliest
 * required-date order until the invoice quantity is fulfilled or we run out of
 * open quantity.  Price variance aborts the allocation immediately.
 */
export function allocateBlanketLines(
  opts: BlanketAllocOpts,
): BlanketAllocResult {
  const { lines, qtyNeeded, priceCheck, onConsume } = opts;

  // Sort chronologically (undefined dates go last)
  const ordered = [...lines].sort((a, b) => {
    const da = a.requiredDate
      ? new Date(a.requiredDate).getTime()
      : Number.MAX_SAFE_INTEGER;
    const db = b.requiredDate
      ? new Date(b.requiredDate).getTime()
      : Number.MAX_SAFE_INTEGER;
    return da - db;
  });

  let qtyLeft = qtyNeeded;
  const consumed: BlanketConsume[] = [];
  let priceVariance = false;
  let violatedLine: SchedLine | undefined;

  for (const line of ordered) {
    const openQty = Math.max(
      0,
      (line.quantity ?? 0) - (line.matchedQuantity ?? 0),
    );
    if (openQty <= 0) continue;

    if (priceCheck && !priceCheck(line)) {
      priceVariance = true;
      violatedLine = line;
      break; // stop allocation when price out of tolerance
    }

    const consume = Math.min(openQty, qtyLeft);
    if (consume <= 0) continue;

    consumed.push({ line, consumedQty: consume });
    if (onConsume) onConsume(line, consume);

    qtyLeft -= consume;
    if (qtyLeft <= 0) break; // fully satisfied
  }

  return {
    consumed,
    qtyMatched: qtyNeeded - qtyLeft,
    priceVariance,
    violatedLine,
    qtyRemainingNeed: qtyLeft,
  };
}
