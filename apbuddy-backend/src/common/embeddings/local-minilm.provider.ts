import { Injectable, Logger } from '@nestjs/common';
import { EmbeddingsProvider } from './embeddings.provider';

// Local MiniLM embedding provider using @xenova/transformers.  The model is
// downloaded on first use and cached to disk (~90 MB).  To keep unit tests
// fast and deterministic we fall back to zero-vectors when running under the
// Jest environment (detected via NODE_ENV === 'test').

@Injectable()
export class LocalMiniLMProvider implements EmbeddingsProvider {
  private static pipeline: any | null = null;
  private static loadingPromise: Promise<void> | null = null;
  private readonly logger = new Logger(LocalMiniLMProvider.name);

  private async ensureLoaded() {
    if (process.env.NODE_ENV === 'test') {
      // Skip heavy model load when running unit tests.
      return;
    }

    if (LocalMiniLMProvider.pipeline) return;

    if (!LocalMiniLMProvider.loadingPromise) {
      // Delay dynamic import so local dev doesn’t pay cold-start cost if not used.
      LocalMiniLMProvider.loadingPromise = (async () => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore – ES module default import emitted at runtime
        const { pipeline } = await import('@xenova/transformers');
        LocalMiniLMProvider.pipeline = await pipeline(
          'feature-extraction',
          'intfloat/e5-small-v2',
          {
            quantized: false,
          },
        );
      })();
    }

    await LocalMiniLMProvider.loadingPromise;
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];

    // Return zero vectors during test runs to avoid heavyweight deps.
    if (process.env.NODE_ENV === 'test') {
      return texts.map(() => new Array(768).fill(0));
    }

    await this.ensureLoaded();

    const pipe: any = LocalMiniLMProvider.pipeline;
    if (!pipe) {
      this.logger.error('MiniLM embedding pipeline not initialised');
      throw new Error('MiniLM pipeline unavailable');
    }

    const outputs = [] as number[][];
    for (const text of texts) {
      // intfloat/e5-* models expect the "query: " prefix as per paper.
      // We strip newlines to avoid weird behaviour.
      const cleaned = text.replace(/\s+/g, ' ').trim();

      const embedding = (await pipe(`query: ${cleaned}`, {
        pooling: 'mean',
        normalize: true,
      })) as number[];
      outputs.push(embedding);
    }

    return outputs;
  }
}
