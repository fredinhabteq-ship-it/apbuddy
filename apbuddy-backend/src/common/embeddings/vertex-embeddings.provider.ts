import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PredictionServiceClient,
  helpers,
  protos,
} from '@google-cloud/aiplatform';
import { EmbeddingsProvider } from './embeddings.provider';

@Injectable()
export class VertexEmbeddingsProvider implements EmbeddingsProvider {
  private readonly client = new PredictionServiceClient();

  constructor(
    @Optional() private readonly config: ConfigService = new ConfigService(),
  ) {}

  async embedMany(
    texts: string[],
    endpointResourceName?: string,
  ): Promise<number[][]> {
    const endpoint =
      endpointResourceName ||
      this.config.get<string>('VERTEX_EMBEDDINGS_ENDPOINT');
    if (!endpoint) {
      throw new Error(
        'Vertex AI endpoint resource name not provided (set VERTEX_EMBEDDINGS_ENDPOINT env)',
      );
    }
    if (!texts || texts.length === 0) {
      return [];
    }

    const instances: protos.google.cloud.aiplatform.v1.IValue[] = texts.map(
      (text) =>
        helpers.toValue({
          content: text,
        }) as protos.google.cloud.aiplatform.v1.IValue,
    );

    const request: protos.google.cloud.aiplatform.v1.IPredictRequest = {
      endpoint: endpointResourceName,
      instances: instances,
    };

    try {
      const predictCall = await this.client.predict(request);
      const response: protos.google.cloud.aiplatform.v1.IPredictResponse =
        predictCall[0];

      if (!response.predictions || !Array.isArray(response.predictions)) {
        throw new Error(
          'Unexpected Vertex AI response structure: no predictions array.',
        );
      }

      return response.predictions.map(
        (predictionProto: protos.google.protobuf.IValue | null | undefined) => {
          if (!predictionProto) {
            throw new Error('Received null or undefined prediction item.');
          }
          const prediction = helpers.fromValue(predictionProto as any);
          if (
            prediction &&
            typeof prediction === 'object' &&
            (prediction as any).embeddings &&
            Array.isArray((prediction as any).embeddings.values)
          ) {
            return (prediction as any).embeddings.values as number[];
          }
          throw new Error(
            'Unexpected structure for an embedding prediction item.',
          );
        },
      );
    } catch (error) {
      throw error;
    }
  }
}
