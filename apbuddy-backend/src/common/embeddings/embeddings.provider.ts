export const EMBEDDINGS = Symbol('EMBEDDINGS_PROVIDER');

export interface EmbeddingsProvider {
  embedMany(
    texts: string[],
    endpointResourceName?: string,
  ): Promise<number[][]>;
}
