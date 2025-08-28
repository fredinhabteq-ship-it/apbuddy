import { CachedEmbeddingsProvider } from './cached-embeddings.provider';
import { LocalMiniLMProvider } from './local-minilm.provider';
import { VertexEmbeddingsProvider } from './vertex-embeddings.provider';
import { GeminiEmbeddingsProvider } from './gemini-embeddings.provider';
import { NoopEmbeddingsProvider } from './noop-embeddings.provider';
import { OpenAIEmbeddingsProvider } from './openai-embeddings.provider';
import { CohereEmbeddingsProvider } from './cohere-embeddings.provider';
import { EmbeddingsProvider } from './embeddings.provider';
import { ConfigService } from '@nestjs/config';

export interface EmbeddingsFactoryConfig {
  provider?: string;
  batchSize?: number;
  concurrency?: number;
}

/**
 * Factory helper to construct an EmbeddingsProvider based on env variables or
 * explicit config.  All non-noop providers are automatically wrapped with the
 * CachedEmbeddingsProvider.
 */
export function makeEmbeddingsProvider(
  config: ConfigService,
  cfg: EmbeddingsFactoryConfig = {},
): EmbeddingsProvider {
  const providerName = (
    cfg.provider ??
    config.get<string>('EMBEDDINGS_PROVIDER', 'gemini')
  ).toLowerCase();
  const batchSize =
    cfg.batchSize ?? Number(config.get('EMBEDDINGS_BATCH_SIZE', 100));
  const concurrency =
    cfg.concurrency ?? Number(config.get('EMBEDDINGS_CONCURRENCY', 5));

  if (['noop', 'none', 'disabled'].includes(providerName)) {
    return new NoopEmbeddingsProvider();
  }

  let underlying: EmbeddingsProvider;

  switch (providerName) {
    case 'local':
    case 'minilm':
      underlying = new LocalMiniLMProvider();
      break;
    case 'vertex':
      underlying = new VertexEmbeddingsProvider();
      break;
    case 'gemini':
      underlying = new GeminiEmbeddingsProvider();
      break;
    case 'openai':
      underlying = new OpenAIEmbeddingsProvider(config);
      break;
    case 'cohere':
      underlying = new CohereEmbeddingsProvider(config);
      break;
    default:
      // Fallback to Vertex for unknown values to maintain compatibility
      underlying = new VertexEmbeddingsProvider();
  }

  return new CachedEmbeddingsProvider(
    underlying,
    providerName,
    batchSize,
    concurrency,
  );
}
