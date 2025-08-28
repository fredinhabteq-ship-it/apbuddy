import {
  LineItemMatchingEngine,
  LineItem,
  MatchResult,
} from './line-item-matching.engine';
import {
  EMBEDDINGS,
  EmbeddingsProvider,
} from '@/common/embeddings/embeddings.provider';
import { LlmClient } from '@/common/llm/llm.client';
import { ConfigService } from '@nestjs/config';

describe('LineItemMatchingEngine', () => {
  let engine: LineItemMatchingEngine;
  let mockEmbeddings: EmbeddingsProvider;
  let mockPredict: jest.Mock;
  const originalEndpoint = process.env.LLM_MATCHING_ENDPOINT;

  beforeEach(() => {
    // Mock EmbeddingsProvider
    mockEmbeddings = { embedMany: jest.fn().mockResolvedValue([[0]]) } as any;
    const svc = {
      getThresholds: jest.fn().mockResolvedValue({
        fuzzyThreshold: 0.8,
        tokenSetThreshold: 0.8,
        embedSimilarityThreshold: 0.85,
        overallMinConfidenceScore: 0.7,
        priceTolerancePct: 2,
        priceToleranceAbs: 0.1,
        qtyTolerancePct: 5,
        lineTotalTolerancePct: 10,
        invoiceTotalTolerancePct: 10,
        overReceivedPct: 0,
        underReceivedPct: 0,
        dateToleranceDays: 0,
      }),
    } as any;
    engine = new LineItemMatchingEngine(
      mockEmbeddings,
      svc,
      new LlmClient(new ConfigService()),
    );
    // Disable LLM by default
    delete process.env.LLM_MATCHING_ENDPOINT;
    // Spy on PredictionServiceClient
    mockPredict = jest.fn();
    (engine as any).llmClient = { predict: mockPredict };
  });

  afterEach(() => {
    process.env.LLM_MATCHING_ENDPOINT = originalEndpoint;
    jest.resetAllMocks();
  });

  function makeLine(
    description: string,
    qty = 1,
    price = 1,
    code?: string,
  ): LineItem {
    return { description, quantity: qty, unitPrice: price, productCode: code };
  }

  it('matches exact productCode with tolerance', async () => {
    const inv = makeLine('itemA', 5, 10, 'A1');
    const candidates = [makeLine('foo', 5, 10, 'A1')];
    const res = await engine.matchOne(inv, candidates);
    expect(res.method).toBe('exact');
    expect(res.candidateIndex).toBe(0);
    expect(res.score).toBe(1);
  });

  it('matches fuzzy when similarity is above threshold', async () => {
    const inv = makeLine('apple', 5, 10);
    const cand = makeLine('appla', 5, 10);
    const res = await engine.matchOne(inv, [cand]);
    expect(res.method).toBe('fuzzy');
    expect(res.candidateIndex).toBe(0);
    expect(res.score).toBeGreaterThanOrEqual(0.8);
  });

  it('applies tiered price tolerance', async () => {
    const inv = makeLine('apple', 1, 2050);
    const cand = makeLine('apple', 1, 2000);
    const svc = {
      getThresholds: jest.fn().mockResolvedValue({
        fuzzyThreshold: 0.8,
        tokenSetThreshold: 0.8,
        embedSimilarityThreshold: 0.85,
        overallMinConfidenceScore: 0.7,
        priceTolerancePct: 2,
        priceToleranceAbs: 0.1,
        qtyTolerancePct: 5,
        lineTotalTolerancePct: 10,
        invoiceTotalTolerancePct: 10,
        overReceivedPct: 0,
        underReceivedPct: 0,
        dateToleranceDays: 0,
        priceToleranceTiers: [
          { min: 0, max: 1000, pct: 5 },
          { min: 1000, pct: 1 },
        ],
      }),
    } as any;
    engine = new LineItemMatchingEngine(
      mockEmbeddings,
      svc,
      new LlmClient(new ConfigService()),
    );
    const res = await engine.matchOne(inv, [cand]);
    expect(res.candidateIndex).toBeNull();
  });

  it('skips candidates with no remaining quantity', async () => {
    const inv = makeLine('apple', 2, 10);
    const cand = { ...makeLine('apple', 2, 10), matchedQuantity: 2 };
    const res = await engine.matchOne(inv, [cand]);
    expect(res.candidateIndex).toBeNull();
    expect(res.method).toBe('none');
  });

  it('fails when line total exceeds tolerance', async () => {
    const inv = makeLine('apple', 2, 20);
    const cand = makeLine('apple', 2, 10);
    const svc = {
      getThresholds: jest.fn().mockResolvedValue({
        fuzzyThreshold: 0.8,
        tokenSetThreshold: 0.8,
        embedSimilarityThreshold: 0.85,
        overallMinConfidenceScore: 0.7,
        priceTolerancePct: 2,
        priceToleranceAbs: 0.1,
        qtyTolerancePct: 5,
        lineTotalTolerancePct: 5,
        invoiceTotalTolerancePct: 5,
        overReceivedPct: 0,
        underReceivedPct: 0,
        dateToleranceDays: 0,
      }),
    } as any;
    engine = new LineItemMatchingEngine(
      mockEmbeddings,
      svc,
      new LlmClient(new ConfigService()),
    );
    const res = await engine.matchOne(inv, [cand]);
    expect(res.candidateIndex).toBeNull();
  });

  it('fails when quantity over received percent', async () => {
    const inv = makeLine('apple', 15, 10);
    const cand = makeLine('apple', 10, 10);
    const svc = {
      getThresholds: jest.fn().mockResolvedValue({
        fuzzyThreshold: 0.8,
        tokenSetThreshold: 0.8,
        embedSimilarityThreshold: 0.85,
        overallMinConfidenceScore: 0.7,
        priceTolerancePct: 2,
        priceToleranceAbs: 0.1,
        qtyTolerancePct: 5,
        lineTotalTolerancePct: 5,
        invoiceTotalTolerancePct: 5,
        overReceivedPct: 20,
        underReceivedPct: 0,
        dateToleranceDays: 0,
      }),
    } as any;
    engine = new LineItemMatchingEngine(
      mockEmbeddings,
      svc,
      new LlmClient(new ConfigService()),
    );
    const res = await engine.matchOne(inv, [cand]);
    expect(res.candidateIndex).toBeNull();
  });
});
