import { CachedEmbeddingsProvider } from '@/common/embeddings/cached-embeddings.provider';
import { EmbeddingsProvider } from '@/common/embeddings/embeddings.provider';

class Dummy implements EmbeddingsProvider {
  calls = 0;
  async embedMany(texts: string[]): Promise<number[][]> {
    this.calls += 1;
    return texts.map(() => new Array(768).fill(0));
  }
}

describe('CachedEmbeddingsProvider', () => {
  it('caches result', async () => {
    const underlying = new Dummy();
    const cached = new CachedEmbeddingsProvider(underlying, 'dummy', 10, 1);

    const text = 'ABC 123';
    await cached.embedMany([text]);
    await cached.embedMany([text]);

    expect(underlying.calls).toBe(1);
  });
});
