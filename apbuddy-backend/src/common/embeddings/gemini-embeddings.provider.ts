import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
// Uses global fetch (Node 18+) for network calls
import { EmbeddingsProvider } from './embeddings.provider';
import { GoogleAuth } from 'google-auth-library'; // For fetching auth tokens

interface VertexAIEmbedRequestBody {
  instances: Array<{ content: string }>;
}

interface VertexAIEmbedResponsePrediction {
  embeddings: {
    values: number[];
    statistics?: { token_count: number; truncated: boolean };
  };
}

interface VertexAIEmbedResponse {
  predictions: VertexAIEmbedResponsePrediction[];
}

@Injectable()
export class GeminiEmbeddingsProvider implements EmbeddingsProvider {
  private readonly logger = new Logger(GeminiEmbeddingsProvider.name);
  private auth: GoogleAuth;

  constructor(
    @Optional() private readonly config: ConfigService = new ConfigService(),
  ) {
    this.auth = new GoogleAuth({
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });
  }

  async embedMany(
    texts: string[],
    endpointResourceName?: string,
  ): Promise<number[][]> {
    const projectId = this.config.get<string>('GOOGLE_CLOUD_PROJECT');
    const location = this.config.get<string>('GOOGLE_CLOUD_LOCATION');
    // Default to a common Vertex AI embedding model, can be overridden
    // e.g., textembedding-gecko@003, text-embedding-004
    const modelId = this.config.get<string>(
      'GEMINI_EMBEDDING_MODEL',
      'text-embedding-004',
    );

    if (!projectId || !location) {
      this.logger.error(
        'GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION env vars must be set for Vertex AI embeddings.',
      );
      throw new Error(
        'GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION env vars must be set.',
      );
    }

    if (!texts || texts.length === 0) {
      return [];
    }

    // Vertex AI embedding endpoints typically have a limit on instances per request (e.g., 250 for some models, 5 for others)
    // This example does not implement chunking. For production, chunk `texts` if it can exceed model limits.
    // For textembedding-gecko@003, the limit is 250 instances.
    if (texts.length > 250) {
      this.logger.warn(
        `GeminiEmbeddingsProvider (Vertex AI): Input has ${texts.length} texts, but model limit is typically lower (e.g., 250 for gecko). Consider batching/chunking.`,
      );
    }

    const instances = texts.map((text) => ({ content: text }));
    const requestBody: VertexAIEmbedRequestBody = { instances };

    // If a full endpointResourceName (for a custom deployed Vertex AI Endpoint) is provided, use it.
    // Otherwise, construct the URL for a publisher model.
    const url = endpointResourceName
      ? `https://${location}-aiplatform.googleapis.com/v1/${endpointResourceName}:predict`
      : `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${modelId}:predict`;

    try {
      const client = await this.auth.getClient();
      const headers = await client.getRequestHeaders();

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!res.ok) {
        const errorBody = await res.text();
        this.logger.error(
          `Vertex AI (Gemini) embedding request failed with status ${res.status}: ${errorBody}`,
        );
        throw new Error(`Vertex AI API error ${res.status}: ${errorBody}`);
      }

      const json = (await res.json()) as VertexAIEmbedResponse;

      if (!json.predictions || !Array.isArray(json.predictions)) {
        this.logger.error(
          'Unexpected Vertex AI embedding response structure. "predictions" array not found.',
        );
        throw new Error('Unexpected Vertex AI embedding response structure');
      }

      return json.predictions.map((pred) => {
        if (
          !pred.embeddings ||
          !pred.embeddings.values ||
          !Array.isArray(pred.embeddings.values)
        ) {
          this.logger.error(
            'Unexpected Vertex AI embedding response structure. Embedding "values" not found or not an array.',
          );
          throw new Error('Malformed prediction object in Vertex AI response');
        }
        return pred.embeddings.values;
      });
    } catch (err) {
      this.logger.error(
        `Vertex AI (Gemini) embedding request processing failed: ${(err as Error).message}`,
      );
      throw err instanceof Error
        ? err
        : new Error(`Vertex AI embedding failed: ${err}`);
    }
  }
}
