import { allocateBlanketLines } from './blanket-allocator';
import { SchedLine } from './types';

describe('allocateBlanketLines', () => {
  const makeLine = (
    id: number,
    qty: number,
    matched = 0,
    price = 1,
    requiredDate?: string,
  ): SchedLine => ({
    id,
    description: 'item',
    quantity: qty,
    matchedQuantity: matched,
    unitPrice: price,
    requiredDate,
  });

  it('partially consumes across multiple lines', () => {
    const lines = [
      makeLine(1, 5, 2, 1, '2024-01-01'), // open 3
      makeLine(2, 4, 0, 1, '2024-02-01'),
    ];
    const res = allocateBlanketLines({ lines, qtyNeeded: 4 });
    expect(res.qtyMatched).toBe(4);
    expect(res.priceVariance).toBe(false);
    expect(res.consumed).toEqual([
      { line: lines[0], consumedQty: 3 },
      { line: lines[1], consumedQty: 1 },
    ]);
    expect(res.qtyRemainingNeed).toBe(0);
  });

  it('stops allocation on price variance', () => {
    const lines = [
      makeLine(1, 2, 0, 10, '2024-01-01'),
      makeLine(2, 5, 0, 20, '2024-02-01'),
    ];
    const priceCheck = (l: SchedLine) => l.unitPrice === 10;
    const res = allocateBlanketLines({ lines, qtyNeeded: 5, priceCheck });
    expect(res.priceVariance).toBe(true);
    expect(res.violatedLine).toBe(lines[1]);
    expect(res.qtyMatched).toBe(2);
    expect(res.qtyRemainingNeed).toBe(3);
    expect(res.consumed).toEqual([{ line: lines[0], consumedQty: 2 }]);
  });
});
