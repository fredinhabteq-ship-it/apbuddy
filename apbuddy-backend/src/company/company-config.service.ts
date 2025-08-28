import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@/prisma/prisma.service';

// Interfaces for matching configuration thresholds
export interface PriceToleranceTier {
  min: number;
  max?: number;
  pct: number;
}

export interface MatchingThresholds {
  /** Dice coefficient threshold (0-1) */
  fuzzyThreshold: number;
  /** Fuzzball.token_set_ratio threshold (0-1) */
  tokenSetThreshold: number;
  /** Cosine similarity threshold for accepting embedding match (0-1) */
  embedSimilarityThreshold: number;
  /** Absolute minimum confidence accepted for any match (0-1) */
  overallMinConfidenceScore: number;
  /** Allowed % price variance (eg 2 = ±2 %) */
  priceTolerancePct: number;
  /** Allowed absolute price variance before % applies */
  priceToleranceAbs: number;
  /** Allowed % quantity variance */
  qtyTolerancePct: number;
  /** Allowed % line total variance */
  lineTotalTolerancePct: number;
  /** Allowed % invoice total variance */
  invoiceTotalTolerancePct: number;
  /** Allowed % quantity over received */
  overReceivedPct: number;
  /** Allowed % quantity under received */
  underReceivedPct: number;
  /** Allowed date difference in days */
  dateToleranceDays: number;
  /** Tiered unit-price tolerances */
  priceToleranceTiers: PriceToleranceTier[];
}

@Injectable()
export class CompanyConfigService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService = new ConfigService(),
  ) {}

  // Cache for general company configurations (key-value pairs)
  private readonly cache = new Map<number, Map<string, string>>();

  // Cache for matching thresholds
  private readonly matchingThresholdsCache = new Map<
    string,
    MatchingThresholds
  >();

  // Original CompanyConfigService methods
  private setCache(companyId: number, key: string, value?: string) {
    let m = this.cache.get(companyId);
    if (!m) {
      m = new Map();
      this.cache.set(companyId, m);
    }
    if (value === undefined) m.delete(key);
    else m.set(key, value);
  }

  async list(companyId: number): Promise<Record<string, string>> {
    const rows = await this.prisma.companyConfig.findMany({
      where: { companyId },
    });
    const map = new Map<string, string>();
    const obj: Record<string, string> = {};
    for (const r of rows) {
      map.set(r.key, r.value);
      obj[r.key] = r.value;
    }
    this.cache.set(companyId, map);
    return obj;
  }

  async get(companyId: number, key: string): Promise<string | undefined> {
    const cached = this.cache.get(companyId)?.get(key);
    if (cached !== undefined) return cached; // Return cached value if available (even if it's a cached miss, which would be `null` or a specific marker)

    const row = await this.prisma.companyConfig.findUnique({
      where: { companyId_key: { companyId, key } },
    });

    if (row) {
      this.setCache(companyId, key, row.value);
      return row.value;
    }

    // Fallback to organization
    const parent = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { organizationId: true } as any,
    } as any);
    const orgId = (parent as any)?.organizationId;

    if (orgId && orgId !== companyId) {
      // Prevent recursion if orgId is the same as companyId
      const val = await this.get(orgId, key); // Recursive call to get config from parent organization
      // Cache the found value (or miss from parent) under the original companyId
      // This prevents re-querying the parent for the same key for this companyId
      this.setCache(companyId, key, val);
      return val;
    }

    // If no orgId, or orgId is the same as companyId (and we already missed), or parent lookup returned undefined
    this.setCache(companyId, key, undefined); // Cache the miss for the current companyId
    return undefined;
  }

  async set(companyId: number, key: string, value: string): Promise<void> {
    await this.prisma.companyConfig.upsert({
      where: { companyId_key: { companyId, key } },
      create: { companyId, key, value },
      update: { value },
    });
    this.setCache(companyId, key, value);
  }

  async delete(companyId: number, key: string): Promise<void> {
    await this.prisma.companyConfig
      .delete({
        where: { companyId_key: { companyId, key } },
      })
      .catch(() => undefined); // Ignore if not found
    this.cache.get(companyId)?.delete(key);
  }

  // Matching threshold helpers

  private parseTiers(val?: string | null): PriceToleranceTier[] {
    if (!val) return [];
    return val
      .split(',')
      .map((part) => {
        const [range, pctStr] = part.split(':');
        const [minStr, maxStr] = range.split('-');
        const tier: PriceToleranceTier = {
          min: Number(minStr.trim()),
          pct: Number(pctStr.trim()),
        };
        if (maxStr && maxStr.trim() !== '') tier.max = Number(maxStr.trim());
        return tier;
      })
      .filter((t) => !Number.isNaN(t.min) && !Number.isNaN(t.pct));
  }

  /**
   * Return thresholds for a given company. First check cached values, then
   * look up overrides in CompanyConfig and fall back to environment defaults.
   */
  async getThresholds(
    companyId?: number,
    vendorId?: number,
  ): Promise<MatchingThresholds> {
    const cacheKey = vendorId
      ? `${companyId ?? 0}-${vendorId}`
      : `c-${companyId ?? 0}`;
    if (this.matchingThresholdsCache.has(cacheKey)) {
      return this.matchingThresholdsCache.get(cacheKey)!;
    }

    const fuzzy = this.config.get<number>('FUZZY_THRESHOLD', 0.8);
    const tsr = this.config.get<number>('TOKEN_SET_THRESHOLD', 0.8);
    const embed = this.config.get<number>('EMBED_SIMILARITY_THRESHOLD', 0.85);
    const overall = this.config.get<number>('OVERALL_MIN_CONFIDENCE_SCORE', 0.7);

    let pricePct = this.config.get<number>('PRICE_TOLERANCE_PCT', 2);
    let priceAbs = this.config.get<number>('PRICE_TOLERANCE_ABS', 0.1);
    let qtyPct = this.config.get<number>('QTY_TOLERANCE_PCT', 5);
    let lineTotalPct = this.config.get<number>('LINE_TOTAL_TOLERANCE', 2);
    let invoiceTotalPct = this.config.get<number>('INVOICE_TOTAL_TOLERANCE', 2);
    let overReceived = this.config.get<number>('OVER_RECEIVED_PCT', 0);
    let underReceived = this.config.get<number>('UNDER_RECEIVED_PCT', 0);
    let dateTol = this.config.get<number>('DATE_TOLERANCE_DAYS', 0);
    let tiers = this.parseTiers(
      this.config.get<string>('PRICE_TOLERANCE_TIERS'),
    );

    if (companyId) {
      const entries = await this.prisma.companyConfig.findMany({
        where: {
          companyId,
          key: {
            in: [
              'PRICE_TOLERANCE_PCT',
              'PRICE_TOLERANCE_ABS',
              'QTY_TOLERANCE_PCT',
              'PRICE_TOLERANCE_TIERS',
              'LINE_TOTAL_TOLERANCE',
              'INVOICE_TOTAL_TOLERANCE',
              'OVER_RECEIVED_PCT',
              'UNDER_RECEIVED_PCT',
              'DATE_TOLERANCE_DAYS',
            ],
          },
        },
      });
      for (const e of entries) {
        const val = Number(e.value);
        if (e.key === 'PRICE_TOLERANCE_PCT' && !Number.isNaN(val))
          pricePct = val;
        if (e.key === 'PRICE_TOLERANCE_ABS' && !Number.isNaN(val))
          priceAbs = val;
        if (e.key === 'QTY_TOLERANCE_PCT' && !Number.isNaN(val)) qtyPct = val;
        if (e.key === 'LINE_TOTAL_TOLERANCE' && !Number.isNaN(val))
          lineTotalPct = val;
        if (e.key === 'INVOICE_TOTAL_TOLERANCE' && !Number.isNaN(val))
          invoiceTotalPct = val;
        if (e.key === 'OVER_RECEIVED_PCT' && !Number.isNaN(val))
          overReceived = val;
        if (e.key === 'UNDER_RECEIVED_PCT' && !Number.isNaN(val))
          underReceived = val;
        if (e.key === 'DATE_TOLERANCE_DAYS' && !Number.isNaN(val))
          dateTol = val;
        if (e.key === 'PRICE_TOLERANCE_TIERS') tiers = this.parseTiers(e.value);
      }
    }

    if (vendorId) {
      // Assuming vendor-specific overrides might still be relevant.
      // This mirrors the previous logic from the old service and may need
      // adjustment if vendor overrides are stored differently.
      const vendor = await this.prisma.vendor.findUnique({
        where: { id: vendorId },
      });
      if (vendor && (vendor as any).priceToleranceTiers) {
        // Type assertion for dynamic property
        const parsed = this.parseTiers((vendor as any).priceToleranceTiers);
        if (parsed.length) tiers = parsed;
      }
    }

    const thresholds: MatchingThresholds = {
      fuzzyThreshold: fuzzy,
      tokenSetThreshold: tsr,
      embedSimilarityThreshold: embed,
      overallMinConfidenceScore: overall,
      priceTolerancePct: pricePct,
      priceToleranceAbs: priceAbs,
      qtyTolerancePct: qtyPct,
      lineTotalTolerancePct: lineTotalPct,
      invoiceTotalTolerancePct: invoiceTotalPct,
      overReceivedPct: overReceived,
      underReceivedPct: underReceived,
      dateToleranceDays: dateTol,
      priceToleranceTiers: tiers,
    };

    this.matchingThresholdsCache.set(cacheKey, thresholds);
    return thresholds;
  }

  /**
   * Return wait timeouts for Purchase Orders and Receiving Files. Values are
   * looked up in CompanyConfig with environment fallback.
   */
  async getWaitTimeouts(
    companyId?: number,
  ): Promise<{ poTimeoutMs: number; rfTimeoutMs: number }> {
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    let poTimeout = this.config.get<number>('PO_WAIT_TIMEOUT_MS', thirtyDays);
    let rfTimeout = this.config.get<number>('RF_WAIT_TIMEOUT_MS', thirtyDays);

    if (companyId) {
      const poTimeoutStr = await this.get(companyId, 'PO_WAIT_TIMEOUT_MS');
      if (poTimeoutStr !== undefined && !Number.isNaN(Number(poTimeoutStr))) {
        poTimeout = Number(poTimeoutStr);
      }
      const rfTimeoutStr = await this.get(companyId, 'RF_WAIT_TIMEOUT_MS');
      if (rfTimeoutStr !== undefined && !Number.isNaN(Number(rfTimeoutStr))) {
        rfTimeout = Number(rfTimeoutStr);
      }
    }
    return { poTimeoutMs: poTimeout, rfTimeoutMs: rfTimeout };
  }

  /**
   * Default vendor settings including tolerance and payment terms. Values are
   * looked up in CompanyConfig and fall back to environment variables when
   * unset.
   */
  async getVendorDefaults(companyId?: number): Promise<{
    toleranceType: 'PERCENTAGE' | 'ABSOLUTE';
    toleranceValue: number;
    priceToleranceTiers?: string;
    paymentTerms?: string;
  }> {
    let toleranceType =
      (this.config.get<string>('DEFAULT_VENDOR_TOLERANCE_TYPE') as
        | 'PERCENTAGE'
        | 'ABSOLUTE'
        | undefined) ?? 'PERCENTAGE';
    let toleranceValue = this.config.get<number>(
      'DEFAULT_VENDOR_TOLERANCE_VALUE',
      0,
    );
    let priceToleranceTiers = this.config.get<string>('DEFAULT_VENDOR_PRICE_TIERS');
    let paymentTerms = this.config.get<string>('DEFAULT_VENDOR_PAYMENT_TERMS');

    if (companyId) {
      const entries = await this.prisma.companyConfig.findMany({
        where: {
          companyId,
          key: {
            in: [
              'DEFAULT_VENDOR_TOLERANCE_TYPE',
              'DEFAULT_VENDOR_TOLERANCE_VALUE',
              'DEFAULT_VENDOR_PRICE_TIERS',
              'DEFAULT_VENDOR_PAYMENT_TERMS',
            ],
          },
        },
      });
      for (const e of entries) {
        if (e.key === 'DEFAULT_VENDOR_TOLERANCE_TYPE')
          toleranceType = e.value as any;
        if (e.key === 'DEFAULT_VENDOR_TOLERANCE_VALUE') {
          const v = Number(e.value);
          if (!Number.isNaN(v)) toleranceValue = v;
        }
        if (e.key === 'DEFAULT_VENDOR_PRICE_TIERS')
          priceToleranceTiers = e.value;
        if (e.key === 'DEFAULT_VENDOR_PAYMENT_TERMS') paymentTerms = e.value;
      }
    }

    return {
      toleranceType,
      toleranceValue,
      priceToleranceTiers: priceToleranceTiers ?? undefined,
      paymentTerms: paymentTerms ?? undefined,
    };
  }

  /** Convenience helpers for matching thresholds */
  get fuzzyThreshold() {
    return this.config.get<number>('FUZZY_THRESHOLD', 0.8);
  }
  get tokenSetThreshold() {
    return this.config.get<number>('TOKEN_SET_THRESHOLD', 0.8);
  }
  get embedSimilarityThreshold() {
    return this.config.get<number>('EMBED_SIMILARITY_THRESHOLD', 0.85);
  }
  get overallMinConfidenceScore() {
    return this.config.get<number>('OVERALL_MIN_CONFIDENCE_SCORE', 0.7);
  }
  get priceTolerancePct() {
    return this.config.get<number>('PRICE_TOLERANCE_PCT', 2);
  }
  get priceToleranceAbs() {
    return this.config.get<number>('PRICE_TOLERANCE_ABS', 0.1);
  }
  get qtyTolerancePct() {
    return this.config.get<number>('QTY_TOLERANCE_PCT', 5);
  }
  get lineTotalTolerancePct() {
    return this.config.get<number>('LINE_TOTAL_TOLERANCE', 2);
  }
  get invoiceTotalTolerancePct() {
    return this.config.get<number>('INVOICE_TOTAL_TOLERANCE', 2);
  }
  get overReceivedPct() {
    return this.config.get<number>('OVER_RECEIVED_PCT', 0);
  }
  get underReceivedPct() {
    return this.config.get<number>('UNDER_RECEIVED_PCT', 0);
  }
  get dateToleranceDays() {
    return this.config.get<number>('DATE_TOLERANCE_DAYS', 0);
  }
  get priceToleranceTiers() {
    return this.parseTiers(this.config.get<string>('PRICE_TOLERANCE_TIERS'));
  }

  /** LLM matching Vertex endpoint – empty string when disabled */
  get llmMatchingEndpoint(): string | undefined {
    return this.config.get<string>('LLM_MATCHING_ENDPOINT');
  }

  /**
   * Force reload of cached matching thresholds for a company/vendor.
   */
  async refreshMatchingThresholds(
    companyId: number,
    vendorId?: number,
  ): Promise<void> {
    const cacheKey = vendorId ? `${companyId}-${vendorId}` : `c-${companyId}`;
    if (this.matchingThresholdsCache.has(cacheKey)) {
      this.matchingThresholdsCache.delete(cacheKey);
    }
    await this.getThresholds(companyId, vendorId); // repopulate
  }
}
