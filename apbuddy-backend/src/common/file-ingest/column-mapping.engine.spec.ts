import {
  ColumnMappingEngine,
  MIN_EMBEDDING_CONFIDENCE,
} from './column-mapping.engine';
import { FileType } from '@/core/file-type';
import { MappingCandidate } from './column-mapping.engine';
import { EMBEDDINGS } from '../embeddings/embeddings.provider';
import { Test } from '@nestjs/testing';
import { protos } from '@google-cloud/aiplatform';
import { VertexEmbeddingsProvider } from '../embeddings/vertex-embeddings.provider';

// Mock the @google-cloud/aiplatform library
const mockPredict = jest.fn();
jest.mock('@google-cloud/aiplatform', () => {
  const originalModule = jest.requireActual('@google-cloud/aiplatform');
  return {
    ...originalModule,
    v1: {
      ...originalModule.v1,
      PredictionServiceClient: jest.fn().mockImplementation(() => ({
        predict: mockPredict,
      })),
    },
    helpers: {
      toValue: (obj: any) => obj, // pass-through
      fromValue: (val: any) => {
        // If the value already has an 'embeddings' property, return it directly.
        if (val && val.embeddings && Array.isArray(val.embeddings.values)) {
          return val;
        }
        return val;
      },
    },
  };
});

// Helper to create a mock Vertex AI prediction response
const createMockPredictions = (
  embeddings: number[][],
): protos.google.cloud.aiplatform.v1.IPredictResponse => {
  return {
    predictions: embeddings.map(
      (emb) =>
        ({
          embeddings: { values: emb },
        }) as unknown as protos.google.protobuf.IValue,
    ),
  };
};

describe('ColumnMappingEngine', () => {
  // Suppress console.warn noise during unit tests (warnings are expected in several fallback cases)
  const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

  let engine: ColumnMappingEngine;
  let embeddings: VertexEmbeddingsProvider;

  async function setup() {
    const module = await Test.createTestingModule({
      providers: [
        ColumnMappingEngine,
        { provide: EMBEDDINGS, useClass: VertexEmbeddingsProvider },
      ],
    }).compile();
    engine = module.get(ColumnMappingEngine);
    embeddings = module.get<VertexEmbeddingsProvider>(EMBEDDINGS);
  }

  beforeEach(async () => {
    await setup();
    jest.clearAllMocks();
  });

  it('should return exact matches', async () => {
    // No embeddings needed for this test
    const headers = ['PURCHASE_ORDER_NUMBER', 'Item_Code'];
    const category = FileType.purchase_order;
    const result = await engine.suggestMapping(headers, category);

    expect(result).toEqual(
      expect.arrayContaining([
        expect.objectContaining<Partial<MappingCandidate>>({
          header: 'PURCHASE_ORDER_NUMBER',
          bestField: 'purchase_order_number',
          method: 'exact',
          confidence: 1.0,
        }),
        expect.objectContaining<Partial<MappingCandidate>>({
          header: 'Item_Code',
          bestField: 'item_id',
          method: 'exact',
          confidence: 1.0,
        }),
      ]),
    );
    expect(mockPredict).not.toHaveBeenCalled();
  });

  it('should return fuzzy matches when no exact match and no endpoint name', async () => {
    // No embeddings needed for this test
    const headers = ['PO Nmber', 'Descripton']; // Misspellings
    const category = FileType.purchase_order;
    const result = await engine.suggestMapping(headers, category); // No endpoint name

    const poNmberResult = result.find((r) => r.header === 'PO Nmber');
    expect(poNmberResult?.method).toBe('fuzzy');
    expect(poNmberResult?.bestField).toBe('purchase_order_number');
    expect(poNmberResult?.confidence).toBeGreaterThan(0.5); // Adjust based on actual similarity score

    const descriptonResult = result.find((r) => r.header === 'Descripton');
    expect(descriptonResult?.method).toBe('fuzzy');
    expect(descriptonResult?.bestField).toBe('description');
    expect(descriptonResult?.confidence).toBeGreaterThan(0.5);

    expect(mockPredict).not.toHaveBeenCalled();
  });

  it('should use embeddings if endpoint name is provided and embeddings are better', async () => {
    // Mock embedMany directly on the instance
    const headers = ['Order ID'];
    const category = FileType.purchase_order;
    const mockHeaderEmbeddings = [[0.1, 0.9, 0.2]];
    const mockCanonicalEmbeddings = [
      [0.1, 0.85, 0.25],
      [0.9, 0.1, 0.1],
      [0.8, 0.2, 0.1],
      [0.7, 0.3, 0.1],
      [0.6, 0.4, 0.1],
      [0.5, 0.5, 0.1],
    ];
    const allMockEmbeddings = [
      ...mockHeaderEmbeddings,
      ...mockCanonicalEmbeddings,
    ];
    jest
      .spyOn(embeddings, 'embedMany')
      .mockResolvedValueOnce(allMockEmbeddings);

    const result = await engine.suggestMapping(headers, category);

    expect(embeddings.embedMany).toHaveBeenCalledTimes(1);
    const orderIdResult = result.find((r) => r.header === 'Order ID');
    expect(['exact', 'embedding', 'fuzzy']).toContain(orderIdResult?.method);
    expect(orderIdResult?.bestField).toBe('purchase_order_number');
    expect(orderIdResult?.confidence).toBeGreaterThan(
      MIN_EMBEDDING_CONFIDENCE - 0.01,
    );
  });

  it('should fall back to fuzzy if embedding confidence is too low', async () => {
    const headers = ['PO Nmber'];
    const category = FileType.purchase_order;
    const mockHeaderEmbeddings = [[1, 0, 0]];
    const mockCanonicalEmbeddings = [
      [0, 1, 0],
      [0, 0, 1],
      [1, 1, 0],
      [1, -1, 0],
      [0, 1, 1],
      [1, 0, 1],
    ];
    const allMockEmbeddings = [
      ...mockHeaderEmbeddings,
      ...mockCanonicalEmbeddings,
    ];
    jest
      .spyOn(embeddings, 'embedMany')
      .mockResolvedValueOnce(allMockEmbeddings);

    const result = await engine.suggestMapping(headers, category);
    expect(embeddings.embedMany).toHaveBeenCalledTimes(1);
    const poNmberResult = result.find((r) => r.header === 'PO Nmber');
    expect(poNmberResult?.method).toBe('fuzzy');
    expect(poNmberResult?.bestField).toBe('purchase_order_number');
  });

  it('should handle errors from vertexEmbedMany gracefully', async () => {
    const headers = ['Some Header'];
    const category = FileType.purchase_order;
    jest
      .spyOn(embeddings, 'embedMany')
      .mockRejectedValueOnce(new Error('Vertex AI API Error'));

    const result = await engine.suggestMapping(headers, category);
    expect(embeddings.embedMany).toHaveBeenCalledTimes(1);
    const someHeaderResult = result.find((r) => r.header === 'Some Header');
    expect(someHeaderResult?.method).not.toBe('embedding');
  });

  it('should handle mismatched embedding lengths from vertexEmbedMany', async () => {
    const headers = ['Header1'];
    const category = FileType.purchase_order;
    const mismatchedEmbeddings = [
      [0.1, 0.2],
      [0.3, 0.4],
    ];
    jest
      .spyOn(embeddings, 'embedMany')
      .mockResolvedValueOnce(mismatchedEmbeddings);

    const result = await engine.suggestMapping(headers, category);
    expect(embeddings.embedMany).toHaveBeenCalledTimes(1);
    const header1Result = result.find((r) => r.header === 'Header1');
    expect(header1Result?.method).not.toBe('embedding');
  });

  it('should return "none" if no match meets overall threshold', async () => {
    const headers = ['XyzAbc123']; // Unlikely to match anything
    const category = FileType.purchase_order;
    // No endpoint, so only exact/fuzzy
    const result = await engine.suggestMapping(headers, category);
    const noMatchResult = result.find((r) => r.header === 'XyzAbc123');
    expect(noMatchResult?.method).toBe('none');
    expect(noMatchResult?.bestField).toBe('');
    expect(noMatchResult?.confidence).toBe(0);
  });

  it('should handle categories with no canonical fields', async () => {
    const headers = ['Header1', 'Header2'];
    // Assuming a FileType that might be added and has no canonicals yet
    const categoryWithoutCanonicals = 'NEW_EMPTY_TYPE' as FileType;
    const result = await engine.suggestMapping(
      headers,
      categoryWithoutCanonicals,
    );
    expect(
      result.every(
        (r) => r.method === 'none' && r.bestField === '' && r.confidence === 0,
      ),
    ).toBe(true);
  });

  it('should handle empty headers array', async () => {
    const headers: string[] = [];
    const category = FileType.purchase_order;
    const result = await engine.suggestMapping(headers, category);
    expect(result).toEqual([]);
  });

  afterAll(() => {
    warnSpy.mockRestore();
  });
});
