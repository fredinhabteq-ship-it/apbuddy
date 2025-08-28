import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmbeddingsProvider } from './embeddings.provider';

interface CohereEmbedResponse {
  embeddings: number[][];
}

@Injectable()
export class CohereEmbeddingsProvider implements EmbeddingsProvider {
  private readonly logger = new Logger(CohereEmbeddingsProvider.name);

  constructor(private readonly config: ConfigService) {}

  async embedMany(
    texts: string[],
    endpointResourceName?: string,
  ): Promise<number[][]> {
    const apiKey = this.config.get<string>('COHERE_API_KEY');
    if (!apiKey) throw new Error('COHERE_API_KEY env var must be set');

    if (texts.length === 0) return [];

    const model = this.config.get<string>('COHERE_EMBEDDING_MODEL', 'embed-english-v3.0');

    const res = await fetch('https://api.cohere.ai/v1/embed', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ texts, model }),
    });

    if (!res.ok) {
      const txt = await res.text();
      this.logger.error(`Cohere embed error ${res.status}: ${txt}`);
      throw new Error(`Cohere error ${res.status}`);
    }

    const json = (await res.json()) as CohereEmbedResponse;
    if (!json.embeddings || json.embeddings.length !== texts.length) {
      throw new Error('Unexpected Cohere embed response');
    }
    return json.embeddings;
  }
}
