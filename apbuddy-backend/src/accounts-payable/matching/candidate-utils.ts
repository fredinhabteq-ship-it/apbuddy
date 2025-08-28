import { LineItem } from './line-item-matching.engine';
export interface CandidateBuildOpts {
  used: Set<number>;
  remaining: number[];
  requestQty: number;
  /**
   * Allow partial quantity consumption. When true, candidates with less
   * remaining quantity than requested will still be returned with the
   * available quantity rather than being zeroed out.
   */
  partialOk?: boolean;
}

/**
 * Build a list of candidate line items for matching. Existing items that have
 * been fully consumed are given quantity 0 so `matchOne` will ignore them. If a
 * candidate has a non-zero quantity, the function will supply the smaller of
 * the remaining candidate quantity or the requested invoice quantity.
 */
export function buildCandidates(
  items: LineItem[],
  opts: CandidateBuildOpts,
): LineItem[] {
  const { used, remaining, requestQty, partialOk = false } = opts;
  return items.map((item, idx) => {
    if (used.has(idx)) return { ...item, quantity: 0 };

    const canSplit = item.quantity !== undefined && item.quantity > 0;
    if (canSplit) {
      const left = remaining[idx];
      if (left <= 0) return { ...item, quantity: 0 };
      if (partialOk) {
        return { ...item, quantity: Math.min(left, requestQty) };
      }
      return left >= requestQty
        ? { ...item, quantity: requestQty }
        : { ...item, quantity: 0 };
    }

    return { ...item, quantity: requestQty };
  });
}
