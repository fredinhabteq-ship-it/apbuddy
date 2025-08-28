import * as promClient from 'prom-client';

/**
 * Counter for total line-item match results, labeled by method used.
 */
export const lineItemMatchCounter = new promClient.Counter({
  name: 'apbuddy_line_item_match_total',
  help: 'Total number of line-item match results by method',
  labelNames: ['method'],
});

/**
 * Histogram of line-item match confidence scores.
 */
export const lineItemMatchConfidence = new promClient.Histogram({
  name: 'apbuddy_line_item_match_confidence',
  help: 'Distribution of line-item match confidence scores',
  buckets: [0.25, 0.5, 0.75, 0.9, 1.0],
});
