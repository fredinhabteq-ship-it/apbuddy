import { Inject, Injectable, Logger } from '@nestjs/common';
import * as natural from 'natural';
import * as fuzz from 'fuzzball';
import * as promClient from 'prom-client';

import { normalize, cosine } from '@/common/utils';
import {
  EMBEDDINGS,
  EmbeddingsProvider,
} from '@/common/embeddings/embeddings.provider';
import { buildCandidates } from './candidate-utils';
import {
  CompanyConfigService,
  MatchingThresholds,
} from '@/company/company-config.service';
import { LlmClient } from '@/common/llm/llm.client';

// ───────────────────────────── Types ───────────────────────────────

export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  /** Quantity already matched/invoiced against this line */
  matchedQuantity?: number;
  productCode?: string;
}

export interface MatchResult {
  candidateIndex: number | null;
  method: 'exact' | 'productCode' | 'fuzzy' | 'embedding' | 'llm' | 'none';
  /** Normalised confidence score (0-1). */
  score: number;
}

// ──────────────────────────── Metrics ─────────────────────────────

const FuzzyDiceOk = new promClient.Counter({
  name: 'apbuddy_fuzzy_dice_ok_total',
  help: 'Fuzzy matches that satisfied Dice coefficient threshold',
});

const FuzzyTsrOk = new promClient.Counter({
  name: 'apbuddy_fuzzy_tokenset_ok_total',
  help: 'Fuzzy matches that satisfied token-set-ratio threshold',
});

const FuzzyFail = new promClient.Counter({
  name: 'apbuddy_fuzzy_fail_total',
  help: 'Fuzzy comparisons that did not meet any threshold',
});

const LlmCalls = new promClient.Counter({
  name: 'apbuddy_line_item_llm_calls_total',
  help: 'Total calls to line-item LLM fallback',
});

const LlmFailures = new promClient.Counter({
  name: 'apbuddy_line_item_llm_failures_total',
  help: 'LLM fallback calls that failed (error or low score)',
});

const MatchLatency = new promClient.Histogram({
  name: 'apbuddy_line_item_matching_latency_seconds',
  help: 'Latency of single line-item match',
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});

// ──────────────────────────── Engine ──────────────────────────────

@Injectable()
export class LineItemMatchingEngine {
  private readonly logger = new Logger(LineItemMatchingEngine.name);

  private hasQtyRemaining(cand: LineItem): boolean {
    if (cand.quantity === undefined || cand.quantity === 0) return true;
    const matched = cand.matchedQuantity ?? 0;
    return matched < cand.quantity;
  }

  private withinTolerance(
    inv: LineItem,
    cand: LineItem,
    t: MatchingThresholds,
  ): boolean {
    // Treat missing or zero candidate numbers as "not applicable" so the
    // tolerance check does not automatically fail when RF items lack price or
    // quantity data.

    let priceOk = true;
    if (cand.unitPrice !== undefined && cand.unitPrice !== 0) {
      let pct = t.priceTolerancePct;
      if (t.priceToleranceTiers && t.priceToleranceTiers.length) {
        const tier = t.priceToleranceTiers.find(
          (tr) =>
            cand.unitPrice >= tr.min &&
            (tr.max === undefined || cand.unitPrice < tr.max),
        );
        if (tier) pct = tier.pct;
      }
      const priceDiff = Math.abs(inv.unitPrice - cand.unitPrice);
      const priceAllowed = Math.max(
        t.priceToleranceAbs,
        (pct / 100) * cand.unitPrice,
      );
      priceOk = priceDiff <= priceAllowed;
    }

    let qtyOk = true;
    if (cand.quantity !== undefined && cand.quantity !== 0) {
      const overAllowed = cand.quantity * (1 + t.overReceivedPct / 100);
      const underAllowed = cand.quantity * (1 - t.underReceivedPct / 100);
      qtyOk = inv.quantity <= overAllowed && inv.quantity >= underAllowed;
    }

    let lineOk = true;
    if (
      cand.unitPrice !== undefined &&
      cand.quantity !== undefined &&
      cand.unitPrice !== 0 &&
      cand.quantity !== 0
    ) {
      const invTotal = inv.quantity * inv.unitPrice;
      const candTotal = cand.quantity * cand.unitPrice;
      const diff = Math.abs(invTotal - candTotal);
      const allowed = (t.lineTotalTolerancePct / 100) * candTotal;
      lineOk = diff <= allowed;
    }

    return priceOk && qtyOk && lineOk;
  }

  constructor(
    @Inject(EMBEDDINGS) private readonly embeddings: EmbeddingsProvider,
    private readonly cfg: CompanyConfigService,
    private readonly llm: LlmClient,
  ) {}

  /**
   * Match a single invoice line item against candidate PO / RF lines.
   * `preEmbeddings` is a cache shared across items during a matching session
   * to avoid duplicate embed calls.
   */
  async matchOne(
    invoice: LineItem,
    candidates: LineItem[],
    preEmbeddings: Map<string, number[]> = new Map(),
    companyId?: number,
    vendorId?: number,
  ): Promise<MatchResult> {
    const timer = MatchLatency.startTimer();

    const thresholds: MatchingThresholds = await this.cfg.getThresholds(
      companyId,
      vendorId,
    );

    // ── 1. Exact product-code match ────────────────────────────────
    if (invoice.productCode) {
      const inv = invoice.productCode.trim().toLowerCase();
      for (let i = 0; i < candidates.length; i++) {
        if (!this.hasQtyRemaining(candidates[i])) continue;
        if (!this.withinTolerance(invoice, candidates[i], thresholds)) continue;
        const candCode = candidates[i].productCode?.trim().toLowerCase();
        if (!candCode) continue;
        if (inv === candCode) {
          timer();
          return { candidateIndex: i, method: 'exact', score: 1 };
        }
      }
      // If exact failed, attempt Jaro-Winkler ≥ 0.95
      for (let i = 0; i < candidates.length; i++) {
        if (!this.hasQtyRemaining(candidates[i])) continue;
        if (!this.withinTolerance(invoice, candidates[i], thresholds)) continue;
        const candCode = candidates[i].productCode?.trim().toLowerCase();
        if (!candCode) continue;
        const jw = natural.JaroWinklerDistance(inv, candCode);
        if (jw >= 0.95) {
          timer();
          return { candidateIndex: i, method: 'productCode', score: jw };
        }
      }
    }

    // Pre-compute normalised invoice description once
    const invDescNorm = normalize(invoice.description);

    // ── 2. Fuzzy description match (Dice + token-set-ratio) ─────────
    let bestFuzzy: {
      idx: number;
      score: number;
      dice: number;
      tsr: number;
    } | null = null;
    for (let i = 0; i < candidates.length; i++) {
      if (!this.hasQtyRemaining(candidates[i])) continue;
      if (!this.withinTolerance(invoice, candidates[i], thresholds)) continue;
      const candNorm = normalize(candidates[i].description);

      const dice = natural.DiceCoefficient(invDescNorm, candNorm);
      const tsr = fuzz.token_set_ratio(invDescNorm, candNorm) / 100;

      const passDice = dice >= thresholds.fuzzyThreshold;
      const passTsr = tsr >= thresholds.tokenSetThreshold;

      if (passDice) FuzzyDiceOk.inc();
      if (passTsr) FuzzyTsrOk.inc();

      if (passDice || passTsr) {
        const score = Math.max(dice, tsr);
        if (!bestFuzzy || score > bestFuzzy.score) {
          bestFuzzy = { idx: i, score, dice, tsr };
        }
      }
    }

    if (bestFuzzy) {
      timer();
      return {
        candidateIndex: bestFuzzy.idx,
        method: 'fuzzy',
        score: bestFuzzy.score,
      };
    }

    FuzzyFail.inc();

    // ── 3. Embedding similarity ────────────────────────────────────
    // Ensure invoice line embedding present in map
    if (!preEmbeddings.has(invDescNorm)) {
      const [vec] = await this.embeddings.embedMany([invoice.description]);
      preEmbeddings.set(invDescNorm, vec);
    } else {
    }

    const invVec = preEmbeddings.get(invDescNorm)!;

    let bestEmbed: { idx: number; sim: number } | null = null;
    for (let i = 0; i < candidates.length; i++) {
      if (!this.hasQtyRemaining(candidates[i])) continue;
      if (!this.withinTolerance(invoice, candidates[i], thresholds)) continue;
      const candDescNorm = normalize(candidates[i].description);
      if (!preEmbeddings.has(candDescNorm)) {
        const [vec] = await this.embeddings.embedMany([
          candidates[i].description,
        ]);
        preEmbeddings.set(candDescNorm, vec);
      } else {
        // counters are incremented within CachedEmbeddingsProvider
      }

      const candVec = preEmbeddings.get(candDescNorm)!;
      const sim = cosine(invVec, candVec);
      if (!bestEmbed || sim > bestEmbed.sim) {
        bestEmbed = { idx: i, sim };
      }
    }

    if (bestEmbed && bestEmbed.sim >= thresholds.embedSimilarityThreshold) {
      timer();
      return {
        candidateIndex: bestEmbed.idx,
        method: 'embedding',
        score: bestEmbed.sim,
      };
    }

    // ── 4. LLM fallback ─────────────────────────────────────────────
    if (this.cfg.llmMatchingEndpoint) {
      // Prepare list of candidates that pass numeric tolerances
      const tolIndices: number[] = [];
      const tolCandidates: LineItem[] = [];
      for (let i = 0; i < candidates.length; i++) {
        if (
          this.hasQtyRemaining(candidates[i]) &&
          this.withinTolerance(invoice, candidates[i], thresholds)
        ) {
          tolIndices.push(i);
          tolCandidates.push(candidates[i]);
        }
      }

      if (tolCandidates.length > 0) {
        LlmCalls.inc();
        try {
          const response = await this.llm.matchInvoiceLine(
            invoice,
            tolCandidates,
          );
          if (
            response.matchIndex >= 0 &&
            response.matchIndex < tolCandidates.length &&
            response.score >= thresholds.overallMinConfidenceScore
          ) {
            timer();
            return {
              candidateIndex: tolIndices[response.matchIndex] ?? null,
              method: 'llm',
              score: response.score,
            };
          }
        } catch (err) {
          this.logger.warn(`LLM fallback failed: ${(err as Error).message}`);
          LlmFailures.inc();
        }
      }
    }

    timer();
    return { candidateIndex: null, method: 'none', score: 0 };
  }

  /**
   * Match a list of invoice lines against candidate PO and, optionally,
   * Receiving File items.  Each PO/RF line may be matched once unless it
   * contains sufficient quantity for a split.  Quantities are decremented as
   * matches occur so later invoice lines cannot reuse the same item unless
   * quantity remains.
   *
   * @param invoiceItems Invoice line items to match
   * @param poItems      Purchase order candidate lines
   * @param rfItems      Receiving file candidate lines (for level 3)
   * @param level        Matching level (2=PO only, 3=PO+RF)
   * @param companyId    Optional company context for thresholds
   * @returns `true` if every invoice line found a match
   */
  async matchAll(
    invoiceItems: LineItem[],
    poItems: LineItem[],
    rfItems: LineItem[] | undefined,
    level: 2 | 3 = 3,
    companyId?: number,
    vendorId?: number,
  ): Promise<boolean> {
    const embedCache = new Map<string, number[]>();

    // Track which PO items have been consumed and how much quantity remains
    const usedPo = new Set<number>();
    const poRemaining = poItems.map((p) => p.quantity ?? 0);

    for (const inv of invoiceItems) {
      // Build candidate list while respecting already used lines and remaining
      // quantities. `matchOne` will ignore candidates with quantity 0.
      const candidates = buildCandidates(poItems, {
        used: usedPo,
        remaining: poRemaining,
        requestQty: inv.quantity,
      });

      const res = await this.matchOne(
        inv,
        candidates,
        embedCache,
        companyId,
        vendorId,
      );
      if (res.candidateIndex === null) return false;

      const idx = res.candidateIndex;
      const canSplit =
        poItems[idx].quantity !== undefined && poItems[idx].quantity > 0;

      if (canSplit) {
        poRemaining[idx] -= inv.quantity;
        if (poRemaining[idx] <= 0) usedPo.add(idx);
      } else {
        usedPo.add(idx);
      }
    }

    if (level === 3) {
      if (!rfItems) return false;

      // Same logic for receiving file lines
      const usedRf = new Set<number>();
      const rfRemaining = rfItems.map((r) => r.quantity ?? 0);

      for (const inv of invoiceItems) {
        const candidates = buildCandidates(rfItems, {
          used: usedRf,
          remaining: rfRemaining,
          requestQty: inv.quantity,
        });

        const res = await this.matchOne(
          inv,
          candidates,
          embedCache,
          companyId,
          vendorId,
        );
        if (res.candidateIndex === null) return false;

        const idx = res.candidateIndex;
        const canSplit =
          rfItems[idx].quantity !== undefined && rfItems[idx].quantity > 0;

        if (canSplit) {
          rfRemaining[idx] -= inv.quantity;
          if (rfRemaining[idx] <= 0) usedRf.add(idx);
        } else {
          usedRf.add(idx);
        }
      }
    }

    return true;
  }
}
