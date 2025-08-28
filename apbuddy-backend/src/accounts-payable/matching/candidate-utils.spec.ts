import { buildCandidates } from './candidate-utils';
import { LineItem } from './line-item-matching.engine';

describe('buildCandidates partialOk option', () => {
  const makeItem = (qty: number): LineItem => ({
    description: 'item',
    quantity: qty,
    unitPrice: 1,
  });

  it('zeros quantity when left < requestQty and partialOk false', () => {
    const res = buildCandidates([makeItem(5)], {
      used: new Set(),
      remaining: [3],
      requestQty: 5,
    });
    expect(res[0].quantity).toBe(0);
  });

  it('returns remaining when partialOk true', () => {
    const res = buildCandidates([makeItem(5)], {
      used: new Set(),
      remaining: [3],
      requestQty: 5,
      partialOk: true,
    });
    expect(res[0].quantity).toBe(3);
  });
});
