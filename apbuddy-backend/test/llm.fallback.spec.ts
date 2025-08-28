import {
  LineItemMatchingEngine,
  LineItem,
} from '@/accounts-payable/matching/line-item-matching.engine';
import { EmbeddingsProvider } from '@/common/embeddings/embeddings.provider';
import { CompanyConfigService } from '@/company/company-config.service';
import { ConfigService } from '@nestjs/config';

class DummyEmbeddings implements EmbeddingsProvider {
  async embedMany(texts: string[]): Promise<number[][]> {
    return texts.map(() => new Array(768).fill(0));
  }
}

class MockLlmClient {
  constructor(private readonly resp: any) {}
  async matchInvoiceLine() {
    return this.resp;
  }
}

describe('LLM fallback path', () => {
  // choose strings that are unlikely to match via exact/fuzzy so the engine
  // must fall back to the LLM path when enabled.
  const invoice: LineItem = {
    description: 'UniqueInvoiceHeader123',
    quantity: 1,
    unitPrice: 10,
  };
  const candidates: LineItem[] = [
    { description: 'CompletelyDifferent456', quantity: 1, unitPrice: 10 },
    { description: 'AnotherStrange789', quantity: 1, unitPrice: 10 },
  ];

  beforeEach(() => {
    process.env.LLM_MATCHING_ENDPOINT = 'mock://test';
  });

  it('accepts high-confidence answer', async () => {
    const llm = new MockLlmClient({ matchIndex: 0, score: 0.9 });
    const svc = new CompanyConfigService(
      { companyConfig: { findMany: jest.fn().mockResolvedValue([]) } } as any,
      new ConfigService(),
    );
    const engine = new LineItemMatchingEngine(
      new DummyEmbeddings(),
      svc,
      llm as any,
    );
    // sanity check – LLM endpoint must be visible
    expect(
      new CompanyConfigService(
        { companyConfig: { findMany: jest.fn().mockResolvedValue([]) } } as any,
        new ConfigService(),
      ).llmMatchingEndpoint,
    ).toBe('mock://test');

    const res = await engine.matchOne(invoice, candidates, new Map());
    expect(res.method).toBe('llm');
    expect(res.candidateIndex).toBe(0);
  });

  it('rejects low-confidence answer', async () => {
    const llm = new MockLlmClient({ matchIndex: 0, score: 0.5 });
    const svc = new CompanyConfigService(
      { companyConfig: { findMany: jest.fn().mockResolvedValue([]) } } as any,
      new ConfigService(),
    );
    const engine = new LineItemMatchingEngine(
      new DummyEmbeddings(),
      svc,
      llm as any,
    );

    const res = await engine.matchOne(invoice, candidates, new Map());
    expect(res.method).not.toBe('llm');
  });
});
