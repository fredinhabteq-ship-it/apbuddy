/**
 * Normalize a string by stripping non-alphanumeric chars and lowercasing.
 */
export function normalize(s: string): string {
  if (!s) return '';
  // Replace non-alphanumeric with space, then collapse and trim.
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, ' ') // keep spaces as separators
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Compute cosine similarity between two numeric vectors.
 */
export function cosine(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0) return 0;

  const minLen = Math.min(a.length, b.length);

  let dot = 0;
  for (let i = 0; i < minLen; i++) {
    dot += a[i] * b[i];
  }

  const normA = Math.sqrt(a.reduce((sum, ai) => sum + ai * ai, 0));
  const normB = Math.sqrt(b.reduce((sum, bi) => sum + bi * bi, 0));
  if (normA === 0 || normB === 0) return 0.0;
  return dot / (normA * normB);
}
