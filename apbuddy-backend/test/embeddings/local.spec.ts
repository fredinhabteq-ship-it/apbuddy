import { LocalMiniLMProvider } from '@/common/embeddings/local-minilm.provider';

describe('Local MiniLM Embedding Provider', () => {
  const provider = new LocalMiniLMProvider();

  it('returns vector of length 768', async () => {
    const [vec] = await provider.embedMany(['hello world']);
    expect(Array.isArray(vec)).toBe(true);
    expect(vec.length).toBe(768);
  });
});
