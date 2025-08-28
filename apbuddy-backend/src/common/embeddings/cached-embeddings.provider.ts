import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as promClient from 'prom-client';
import { LRUCache } from 'lru-cache';

import { normalize } from '@/common/utils';
import { EmbeddingsProvider } from './embeddings.provider';

/**
 * Adds an in-process LRU cache and Prometheus metrics on top of any underlying
 * EmbeddingsProvider.  Keys are normalised with the same `normalize` helper
 * used by the fuzzy matcher to maximise hit ratio.
 */
@Injectable()
export class CachedEmbeddingsProvider implements EmbeddingsProvider {
  private static readonly logger = new Logger(CachedEmbeddingsProvider.name);

  /**
   * Global LRU cache shared by all instances inside the same process.  Size is
   * capped via env var EMBEDDINGS_CACHE_SIZE (defaults 50k).
   */
  // Inference from `new LRUCache()` is sufficient and avoids TS namespace/type quirks.
  // Using `any` here keeps type generation simple and avoids bundling lru-cache
  // types into our declaration files.
  private static cache: any;

  // ─────────────────────────── Metrics ────────────────────────────
  private static readonly requestsTotal = new promClient.Counter({
    name: 'apbuddy_embedding_requests_total',
    help: 'Outbound embedding requests',
    labelNames: ['provider'],
  });

  private static readonly requestFailures = new promClient.Counter({
    name: 'apbuddy_embedding_request_failures_total',
    help: 'Embedding request failures',
    labelNames: ['provider', 'reason'],
  });

  private static readonly cacheHits = new promClient.Counter({
    name: 'apbuddy_embedding_cache_hits_total',
    help: 'Embedding cache hits',
    labelNames: ['provider'],
  });

  private static readonly cacheMisses = new promClient.Counter({
    name: 'apbuddy_embedding_cache_misses_total',
    help: 'Embedding cache misses',
    labelNames: ['provider'],
  });

  private static readonly cacheGauge = new promClient.Gauge({
    name: 'apbuddy_embedding_cache_entries',
    help: 'Current number of entries in the embedding cache',
    labelNames: ['provider'],
  });

  constructor(
    private readonly underlying: EmbeddingsProvider,
    private readonly providerName: string,
    private readonly batchSize = 100,
    private readonly maxConcurrency = 5,
    private readonly config?: ConfigService,
  ) {
    if (!CachedEmbeddingsProvider.cache) {
      const max = this.config?.get<number>('EMBEDDINGS_CACHE_SIZE', 50_000) ?? 50_000;
      CachedEmbeddingsProvider.cache = new LRUCache({ max });
    }
  }

  async embedMany(texts: string[], endpoint?: string): Promise<number[][]> {
    if (texts.length === 0) return [];

    const results: Array<number[] | null> = new Array(texts.length).fill(null);
    const toFetch: { key: string; text: string; idx: number }[] = [];

    texts.forEach((t, idx) => {
      const key = normalize(t);
      const cached = CachedEmbeddingsProvider.cache.get(key) as
        | number[]
        | undefined;
      if (cached !== undefined) {
        CachedEmbeddingsProvider.cacheHits.inc({ provider: this.providerName });
        results[idx] = cached;
      } else {
        CachedEmbeddingsProvider.cacheMisses.inc({
          provider: this.providerName,
        });
        toFetch.push({ key, text: t, idx });
      }
    });

    if (toFetch.length === 0) return results as number[][];

    // Batch & throttle to control concurrency
    const batches: (typeof toFetch)[] = [];
    for (let i = 0; i < toFetch.length; i += this.batchSize) {
      batches.push(toFetch.slice(i, i + this.batchSize));
    }

    for (let i = 0; i < batches.length; i += this.maxConcurrency) {
      const slice = batches.slice(i, i + this.maxConcurrency);
      await Promise.all(
        slice.map(async (batch) => {
          CachedEmbeddingsProvider.requestsTotal.inc({
            provider: this.providerName,
          });
          const inputs = batch.map((b) => b.text);
          try {
            const embeds = await this.underlying.embedMany(inputs, endpoint);
            if (embeds.length !== inputs.length) {
              throw new Error(
                `Expected ${inputs.length} embeddings, got ${embeds.length}`,
              );
            }
            embeds.forEach((e, j) => {
              const { key, idx } = batch[j];
              CachedEmbeddingsProvider.cache.set(key, e);
              results[idx] = e;
            });
          } catch (err) {
            const reason = (err as Error)?.name ?? 'unknown';
            CachedEmbeddingsProvider.requestFailures.inc({
              provider: this.providerName,
              reason,
            });
            CachedEmbeddingsProvider.logger.error(
              `Embedding batch failed (${this.providerName}): ${(err as Error).message}`,
            );
            throw err;
          }
        }),
      );
    }

    // Update gauge once per call – low cardinality (just provider label)
    CachedEmbeddingsProvider.cacheGauge.set(
      { provider: this.providerName },
      CachedEmbeddingsProvider.cache.size,
    );

    // At this point `results` is fully populated
    return results as number[][];
  }
}
