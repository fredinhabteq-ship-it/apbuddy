import {
  LineItemMatchingEngine,
  LineItem,
} from '@/accounts-payable/matching/line-item-matching.engine';
import {
  EMBEDDINGS,
  EmbeddingsProvider,
} from '@/common/embeddings/embeddings.provider';
import { CompanyConfigService } from '@/company/company-config.service';
import { ConfigService } from '@nestjs/config';
import { LlmClient } from '@/common/llm/llm.client';

// ────────────────────────── Test Stubs ────────────────────────────

class DummyEmbeddings implements EmbeddingsProvider {
  async embedMany(texts: string[]): Promise<number[][]> {
    return texts.map(() => new Array(768).fill(0));
  }
}

describe('Fuzzy matcher', () => {
  const svc = new CompanyConfigService(
    { companyConfig: { findMany: jest.fn().mockResolvedValue([]) } } as any,
    new ConfigService(),
  );
  const engine = new LineItemMatchingEngine(
    new DummyEmbeddings(),
    svc,
    new LlmClient(new ConfigService()),
  );

  it('positive dice/token-set match', async () => {
    const invoice: LineItem = {
      description: 'M8 HEX BOLT 10 mm Zn',
      quantity: 1,
      unitPrice: 1,
    };
    const candidates: LineItem[] = [
      { description: 'Hex Bolt Zn M8 10 mm', quantity: 1, unitPrice: 1 },
    ];

    const res = await engine.matchOne(invoice, candidates, new Map());
    expect(res.method).toBe('fuzzy');
    expect(res.candidateIndex).toBe(0);
  });

  it('negative non-similar', async () => {
    const invoice: LineItem = {
      description: 'Fastener 6 mm',
      quantity: 1,
      unitPrice: 1,
    };
    const candidates: LineItem[] = [
      { description: 'Hex Bolt 10 mm', quantity: 1, unitPrice: 1 },
    ];

    const res = await engine.matchOne(invoice, candidates, new Map());
    expect(res.method).not.toBe('fuzzy');
  });

  it('ignores zero candidate unitPrice in tolerance check', async () => {
    const invoice: LineItem = {
      description: 'M8 HEX BOLT 10 mm Zn',
      quantity: 1,
      unitPrice: 1,
    };
    const candidates: LineItem[] = [
      { description: 'Hex Bolt Zn M8 10 mm', quantity: 1, unitPrice: 0 } as any,
    ];

    const res = await engine.matchOne(invoice, candidates, new Map());
    expect(res.candidateIndex).toBe(0);
  });

  it('ignores zero candidate quantity in tolerance check', async () => {
    const invoice: LineItem = {
      description: 'M8 HEX BOLT 10 mm Zn',
      quantity: 5,
      unitPrice: 1,
    };
    const candidates: LineItem[] = [
      { description: 'M8 HEX BOLT 10 mm Zn', quantity: 0, unitPrice: 1 } as any,
    ];

    const res = await engine.matchOne(invoice, candidates, new Map());
    expect(res.candidateIndex).toBe(0);
  });

  it('ignores undefined candidate quantity and price in tolerance check', async () => {
    const invoice: LineItem = {
      description: 'M8 HEX BOLT 10 mm Zn',
      quantity: 3,
      unitPrice: 2,
    };
    const candidates: LineItem[] = [
      { description: 'M8 HEX BOLT 10 mm Zn' } as any,
    ];

    const res = await engine.matchOne(invoice, candidates, new Map());
    expect(res.candidateIndex).toBe(0);
  });
});
