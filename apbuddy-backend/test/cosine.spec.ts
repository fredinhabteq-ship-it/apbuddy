import { cosine } from '@/common/utils';

describe('cosine util', () => {
  it('handles vectors of equal length', () => {
    const a = [1, 0];
    const b = [0, 1];
    expect(cosine(a, b)).toBeCloseTo(0);
  });

  it('handles vectors of different lengths', () => {
    const a = [1, 2, 3];
    const b = [4, 5];
    // dot=1*4+2*5=14, normA=sqrt(1+4+9)=sqrt(14), normB=sqrt(16+25)=sqrt(41)
    const expected = 14 / (Math.sqrt(14) * Math.sqrt(41));
    expect(cosine(a, b)).toBeCloseTo(expected);
  });
});
