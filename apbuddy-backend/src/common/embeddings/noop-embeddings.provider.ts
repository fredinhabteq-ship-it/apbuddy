import { EmbeddingsProvider } from './embeddings.provider';

const EMBEDDING_DIM = 768; // Adjust if your prod model uses a different size

export class NoopEmbeddingsProvider implements EmbeddingsProvider {
  async embedMany(
    texts: string[],
    endpointResourceName?: string,
  ): Promise<number[][]> {
    return texts.map(() => Array(EMBEDDING_DIM).fill(0));
  }
}
