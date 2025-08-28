import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmbeddingsProvider } from './embeddings.provider';

interface OpenAIEmbeddingResponse {
  data: { embedding: number[] }[];
}

@Injectable()
export class OpenAIEmbeddingsProvider implements EmbeddingsProvider {
  private readonly logger = new Logger(OpenAIEmbeddingsProvider.name);

  constructor(private readonly config: ConfigService) {}

  async embedMany(
    texts: string[],
    endpointResourceName?: string,
  ): Promise<number[][]> {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY env var must be set');
    }
    const model = this.config.get<string>(
      'OPENAI_EMBEDDING_MODEL',
      'text-embedding-3-small',
    );

    if (texts.length === 0) return [];

    const url = 'https://api.openai.com/v1/embeddings';
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model, input: texts }),
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`OpenAI error ${res.status}: ${txt}`);
      }

      const json = (await res.json()) as OpenAIEmbeddingResponse;
      if (!json.data || json.data.length !== texts.length) {
        throw new Error('Unexpected response shape from OpenAI embeddings');
      }
      return json.data.map((d) => d.embedding);
    } catch (err) {
      this.logger.error(
        `OpenAI embeddings request failed: ${(err as Error).message}`,
      );
      throw err;
    }
  }
}
