/**
 * @file column-mapping.engine.ts
 * @description
 * This file implements an intelligent column mapping engine designed to automatically
 * suggest mappings between headers from an uploaded file (e.g., CSV, Excel) and a predefined
 * set of canonical (standard) field names relevant to a specific file type or domain.
 *
 * Problem Solved:
 * When users upload data files, the column headers they use can vary significantly
 * (e.g., "PO Number", "Purchase Order #", "Order ID" all referring to a purchase order number).
 * Manually mapping these varied headers to a standard internal schema for every file upload
 * is tedious, error-prone, and inefficient. This engine automates this process.
 *
 * How it Works:
 * The engine employs a multi-stage strategy to find the best match for each input header:
 * 1. Normalization: Both input headers and canonical field names are normalized
 *    (lowercase, remove special characters) to ensure consistent comparisons.
 * 2. Exact Matching: The simplest and most reliable method. If a normalized header
 *    exactly matches a normalized canonical field, it's considered a perfect match.
 * 3. Fuzzy String Similarity: If no exact match is found, the engine uses string similarity
 *    algorithms (e.g., Dice Coefficient from the `natural` library)
 *    to find the closest canonical field. This handles typos, abbreviations, and minor variations.
 * 4. Embedding-based Similarity (Optional): For more nuanced semantic understanding,
 *    the engine can leverage text embeddings (vector representations of text).
 *    It can fetch embeddings for both input headers and canonical fields from a
 *    Vertex AI endpoint. Cosine similarity between these embedding vectors is then used
 *    to determine semantic closeness. This is particularly useful when headers are
 *    phrased differently but mean the same thing (e.g., "Vendor Name" vs. "Supplier Company").
 *    This step is only performed if configured and if earlier methods don't yield high confidence.
 *
 * Confidence Scoring & Thresholds:
 * Each potential match is assigned a confidence score. The engine uses configurable
 * thresholds for each method (exact, fuzzy, embedding) and an overall minimum confidence
 * threshold to decide if a suggested mapping is reliable enough. If no mapping meets
 * the criteria, it's marked as 'none'.
 *
 * Key Components:
 * - `MappingCandidate`: Interface defining the structure of a single suggested mapping.
 * - `MappingEngineResult`: Interface for the overall result, containing all candidates.
 * - `CANONICAL_FIELDS`: A crucial map in `core/canonical-fields.ts`, this constant defines the
 *   standard field names for various file types.
 * - `suggestMapping()`: The main exported function that takes input headers and a file category,
 *   and returns a promise resolving to an array of `MappingCandidate` objects.
 * - `vertexEmbedMany()`: (If embedding is used) Handles communication with the Vertex AI
 *   endpoint to fetch text embeddings.
 * - `normalize()`, `cosine()`: Utility functions for string normalization and vector similarity.
 *
 * Usage:
 * This engine is typically used in a file ingestion pipeline where, after parsing headers
 * from an uploaded file, `suggestMapping()` is called to get automated mapping suggestions.
 * These suggestions can then be presented to a user for confirmation or correction,
 * or used directly if confidence is high.
 */
import { DiceCoefficient } from 'natural';
import { FileType } from '@/core/file-type';
import { CANONICAL_FIELDS } from '@/core/canonical-fields';
import { Inject, Injectable } from '@nestjs/common';
import {
  EMBEDDINGS,
  EmbeddingsProvider,
} from '../embeddings/embeddings.provider';
import { FIELD_SYNONYMS } from './field-synonyms';
import { cosine, normalize } from '../utils';

/**
 * Represents a candidate mapping for a single header column.
 */
export interface MappingCandidate {
  /** The original header from the input file. */
  header: string;
  /** The canonical field that the header is most likely mapped to. Empty if no confident match. */
  bestField: string;
  /** The confidence score of the mapping (0.0 to 1.0). */
  confidence: number;
  /** The method used to determine the mapping. */
  method: 'exact' | 'fuzzy' | 'embedding' | 'none';
  /** Optional: All scores for this header against all canonical fields, useful for debugging or alternative suggestions. */
  allScores?: { field: string; confidence: number }[];
  /** Optional: Indicates if embedding-based similarity was attempted for this candidate. */
  embeddingAttempted?: boolean;
  /** Optional: Top result from the exact matching stage. */
  exactMatchDetails?: { field: string; confidence: number };
  /** Optional: Top result from the fuzzy matching stage. */
  fuzzyMatchDetails?: { field: string; confidence: number };
  /** Optional: Top result from the embedding matching stage. */
  embeddingMatchDetails?: { field: string; confidence: number };
}

/**
 * The result of the mapping engine, containing all mapping candidates.
 */
export interface MappingEngineResult {
  /** An array of mapping candidates, one for each header in the input. */
  candidates: MappingCandidate[];
  /** The primary method used for generating the mappings (e.g., "fuzzy", "embedding").
   * Note: This field is part of the interface but not actively set by suggestMapping yet. */
  methodUsed: string; // This field is part of the interface but not actively set by suggestMapping yet.
}

/** Confidence score for an exact match (case-insensitive, normalized). */
export const EXACT_MATCH_CONFIDENCE = 1.0;
/** Minimum confidence score for a fuzzy string match to be considered valid. */
export const MIN_FUZZY_CONFIDENCE = 0.6; // Accept slightly lower fuzzy scores
/** Minimum confidence score for an embedding-based match to be considered valid. */
export const MIN_EMBEDDING_CONFIDENCE = 0.4;
/**
 * If confidence from exact/fuzzy methods is below this threshold,
 * and embeddings are available, the system will attempt to use embeddings.
 */
// If fuzzy confidence doesn't reach the valid threshold, try embeddings.
export const EMBEDDING_FALLBACK_TRIGGER_CONFIDENCE = MIN_FUZZY_CONFIDENCE;
/**
 * If the final confidence score for a mapping (that isn't an exact match)
 * falls below this threshold, the mapping method is set to 'none',
 * and the bestField is cleared. This acts as a general floor for non-exact matches.
 */
export const OVERALL_MIN_CONFIDENCE_FOR_MATCH = 0.6; // Adjusted as Jaro-Winkler might give higher baseline scores

@Injectable()
export class ColumnMappingEngine {
  constructor(
    @Inject(EMBEDDINGS) private readonly embeddings: EmbeddingsProvider,
  ) {}

  async suggestMapping(
    headers: string[],
    category: FileType,
  ): Promise<MappingCandidate[]> {
    const canonical: string[] = CANONICAL_FIELDS[category] || [];
    if (canonical.length === 0) {
      return headers.map((header) => ({
        header,
        bestField: '',
        confidence: 0,
        method: 'none',
        allScores: [],
      }));
    }

    let headerEmbeddings: number[][] = [];
    let canonicalEmbeddings: number[][] = [];
    let embeddingsAvailable = false;

    const canUseEmbeddings = headers.length > 0 && canonical.length > 0;

    if (canUseEmbeddings) {
      try {
        const allTextsToEmbed = [...headers, ...canonical];
        // Pass endpoint name to embedMany
        const allEmbeddings = await this.embeddings.embedMany(allTextsToEmbed);

        if (allEmbeddings.length === allTextsToEmbed.length) {
          headerEmbeddings = allEmbeddings.slice(0, headers.length);
          canonicalEmbeddings = allEmbeddings.slice(headers.length);
          embeddingsAvailable = true;
        } else {
          console.warn(
            `[ColumnMappingEngine] Mismatch in expected and received embeddings for category ${category}. Proceeding without embeddings.`,
          );
        }
      } catch (err) {
        const errorMessage = (err as Error).message;
        console.warn(
          `[ColumnMappingEngine] Failed to get embeddings for category ${category}, proceeding without them. Error: ${errorMessage}. ` +
            `If this is a Gemini 404 error ("Requested entity was not found"), please check your GeminiEmbeddingsProvider configuration: ` +
            `ensure the model name (e.g., 'models/embedding-001'), project ID, and location are correct and the Vertex AI API is enabled.`,
        );
        embeddingsAvailable = false;
      }
    }

    // Generate a list of all possible terms to match against (canonical fields + their synonyms)
    const rawExpandedCanonicals = [
      ...new Set(canonical.flatMap((c) => [c, ...(FIELD_SYNONYMS[c] || [])])),
    ];
    // Filter out any terms that normalize to an empty string to avoid JaroWinkler issues
    const expandedCanonicals = rawExpandedCanonicals.filter(
      (s) => normalize(s) !== '',
    );

    // Build a comprehensive reverse lookup for normalized term -> original canonical field
    // for the current file category.
    const synonymToCanonical: Record<string, string> = {};
    for (const canonField of canonical) {
      // Iterate over actual canonical fields for this category
      const normalizedCanonField = normalize(canonField);
      if (normalizedCanonField) {
        // Ensure normalized canonical isn't empty
        synonymToCanonical[normalizedCanonField] = canonField;
      }

      const synonyms = FIELD_SYNONYMS[canonField];
      if (synonyms) {
        synonyms.forEach((syn) => {
          const normalizedSyn = normalize(syn);
          if (normalizedSyn) {
            // Ensure normalized synonym isn't empty
            synonymToCanonical[normalizedSyn] = canonField; // Map normalized synonym to its canonical field
          }
        });
      }
    }

    const result: MappingCandidate[] = [];

    for (let i = 0; i < headers.length; i++) {
      const header = headers[i];
      const normalizedHeader = normalize(header);

      let currentBestField = '';
      let currentConfidence = 0;
      let currentMethod: MappingCandidate['method'] = 'none';
      let currentAllScores: { field: string; confidence: number }[] = [];
      let embeddingWasAttempted = false; // Initialize flag

      let stageExactMatch: MappingCandidate['exactMatchDetails'] | undefined =
        undefined;
      let stageFuzzyMatch: MappingCandidate['fuzzyMatchDetails'] | undefined =
        undefined;
      let stageEmbeddingMatch:
        | MappingCandidate['embeddingMatchDetails']
        | undefined = undefined;

      // 1. Exact Match (against canonical fields and their synonyms)
      for (const canon of canonical) {
        // Check against the canonical field itself
        if (normalizedHeader === normalize(canon)) {
          stageExactMatch = {
            field: canon,
            confidence: EXACT_MATCH_CONFIDENCE,
          };
          currentBestField = canon;
          currentConfidence = EXACT_MATCH_CONFIDENCE;
          currentMethod = 'exact';
          currentAllScores = [
            { field: canon, confidence: EXACT_MATCH_CONFIDENCE },
          ];
          break;
        }
        // Check against synonyms of the current canonical field
        const synonyms = FIELD_SYNONYMS[canon];
        if (synonyms) {
          for (const syn of synonyms) {
            if (normalizedHeader === normalize(syn)) {
              stageExactMatch = {
                field: canon,
                confidence: EXACT_MATCH_CONFIDENCE,
              };
              currentBestField = canon; // Map to the canonical field
              currentConfidence = EXACT_MATCH_CONFIDENCE;
              currentMethod = 'exact';
              currentAllScores = [
                { field: canon, confidence: EXACT_MATCH_CONFIDENCE },
              ];
              break;
            }
          }
        }
        if (currentMethod === 'exact') {
          break;
        }
      }

      // 2. Fuzzy String Similarity (if not an exact match)
      if (currentMethod !== 'exact') {
        const fuzzyScores: { field: string; confidence: number }[] = [];
        for (const expandedCanon of expandedCanonicals) {
          // expandedCanonicals is already filtered
          const normalizedExpandedCanon = normalize(expandedCanon);

          let score = 0; // Default score to 0 (no similarity)

          // DiceCoefficient directly returns similarity (0 to 1).
          // It typically returns 0 if one string is empty and the other is not.
          // If both are empty, it returns 1.0.
          if (normalizedHeader === '' && normalizedExpandedCanon === '') {
            score = 1.0;
          } else if (
            normalizedHeader === '' ||
            normalizedExpandedCanon === ''
          ) {
            score = 0.0;
          } else {
            // Both normalizedHeader and normalizedExpandedCanon are non-empty here.
            score = DiceCoefficient(normalizedHeader, normalizedExpandedCanon);
          }

          const canonicalForExpanded =
            synonymToCanonical[normalizedExpandedCanon];

          if (canonicalForExpanded) {
            fuzzyScores.push({
              field: canonicalForExpanded,
              confidence: score,
            });
          }
        }

        if (fuzzyScores.length > 0) {
          fuzzyScores.sort((a, b) => b.confidence - a.confidence);
          // Deduplicate scores for the same canonical field, keeping the highest
          const bestFuzzyScoresForCanonical = new Map<string, number>();
          for (const score of fuzzyScores) {
            if (
              !bestFuzzyScoresForCanonical.has(score.field) ||
              score.confidence >
                (bestFuzzyScoresForCanonical.get(score.field) ?? 0)
            ) {
              bestFuzzyScoresForCanonical.set(score.field, score.confidence);
            }
          }

          const uniqueSortedFuzzyScores = Array.from(
            bestFuzzyScoresForCanonical.entries(),
          )
            .map(([field, confidence]) => ({ field, confidence }))
            .sort((a, b) => b.confidence - a.confidence);

          if (
            uniqueSortedFuzzyScores.length > 0 &&
            uniqueSortedFuzzyScores[0].confidence > currentConfidence
          ) {
            stageFuzzyMatch = {
              field: uniqueSortedFuzzyScores[0].field,
              confidence: uniqueSortedFuzzyScores[0].confidence,
            };
            currentBestField = uniqueSortedFuzzyScores[0].field;
            currentConfidence = uniqueSortedFuzzyScores[0].confidence;
            currentMethod = 'fuzzy';
            currentAllScores = uniqueSortedFuzzyScores;
          }
        }
      }

      // 3. Embedding-based similarity
      if (
        embeddingsAvailable &&
        currentConfidence < EMBEDDING_FALLBACK_TRIGGER_CONFIDENCE &&
        headerEmbeddings[i]
      ) {
        embeddingWasAttempted = true; // Set flag if embedding logic is entered
        const headerEmb = headerEmbeddings[i];
        const embeddingScores = canonicalEmbeddings
          .map((canonEmb, j) => ({
            field: canonical[j],
            confidence: cosine(headerEmb, canonEmb),
          }))
          .sort((a, b) => b.confidence - a.confidence);

        if (
          embeddingScores.length > 0 &&
          embeddingScores[0].confidence > currentConfidence
        ) {
          stageEmbeddingMatch = {
            field: embeddingScores[0].field,
            confidence: embeddingScores[0].confidence,
          };
          currentBestField = embeddingScores[0].field;
          currentConfidence = embeddingScores[0].confidence;
          currentMethod = 'embedding';
          currentAllScores = embeddingScores;
        }
      }

      // Finalize method based on confidence thresholds
      if (currentMethod === 'exact') {
        // Exact match is always good.
      } else if (currentMethod === 'fuzzy') {
        if (currentConfidence < MIN_FUZZY_CONFIDENCE) {
          currentMethod = 'none';
        }
      } else if (currentMethod === 'embedding') {
        if (currentConfidence < MIN_EMBEDDING_CONFIDENCE) {
          currentMethod = 'none';
        }
      } else {
        currentMethod = 'none';
      }

      if (
        currentMethod !== 'exact' &&
        currentConfidence < OVERALL_MIN_CONFIDENCE_FOR_MATCH
      ) {
        currentMethod = 'none';
      }

      if (currentMethod === 'none') {
        currentBestField = '';
        currentConfidence = 0;
      }

      // Deduplicate and sort allScores
      if (currentAllScores.length > 0) {
        const scoreMap = new Map<string, number>();
        currentAllScores.forEach((s) => {
          if ((s.confidence || 0) > (scoreMap.get(s.field) || 0)) {
            scoreMap.set(s.field, s.confidence);
          }
        });
        currentAllScores = Array.from(scoreMap.entries())
          .map(([field, confidence]) => ({ field, confidence }))
          .sort((a, b) => b.confidence - a.confidence);
      }

      result.push({
        header,
        bestField: currentBestField,
        confidence: currentConfidence,
        method: currentMethod,
        allScores: currentAllScores,
        embeddingAttempted: embeddingWasAttempted, // Pass the flag to the result
        exactMatchDetails: stageExactMatch,
        fuzzyMatchDetails: stageFuzzyMatch,
        embeddingMatchDetails: stageEmbeddingMatch,
      });
    }
    return result;
  }
}
