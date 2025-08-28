import { Injectable, Logger, OnModuleInit, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@/prisma/prisma.service';
import { Decimal } from '@prisma/client/runtime/library';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { InvoiceMatchingStrategy } from './strategy';
import { LineItemMatchingEngine, LineItem } from './line-item-matching.engine';
import { buildCandidates } from './candidate-utils';
import { allocateBlanketLines } from './blanket-allocator';
import { SchedLine, InvoiceItemDto, PoItemDto, RfItemDto } from './types';
import { CompanyConfigService } from '@/company/company-config.service';

// ─────────────────────────────────────────────────────────────────────
// Types & utility helpers
// ---------------------------------------------------------------------


const asNumber = (v: unknown): number =>
  Decimal.isDecimal(v) ? v.toNumber() : Number(v);

interface MatchContext {
  invoice: any;
  invoiceId: number;
  companyId: number;
  vendorId: number;
  matchType: 'TWO_WAY' | 'THREE_WAY';
  matchingLevel: 2 | 3;
  thresholds: any;
  blanketPo: boolean;

  // Purchase order data
  poLinks: any[];
  poSimple: LineItem[];
  allPoItems: PoItemDto[];
  poIndexMap: Map<number, number>;
  poMap: Map<number, any>;

  // Receiving file data (level-3 only)
  rfSimple?: LineItem[];
  allRfItems: RfItemDto[];

  // Mutable tracking during per-line processing
  usedPo: Set<number>;
  poRemaining: number[];
  usedRf: Set<number>;
  rfRemaining: number[];
}

/**
 * MatchingProcessor – orchestrates two-way / three-way invoice matching.
 * The original monolithic attemptMatch() has been decomposed into helpers
 * (loadContext, handleLine, processLines, persistResults) for clarity.
 */
@Injectable()
export class MatchingProcessor implements OnModuleInit {
  private readonly logger = new Logger(MatchingProcessor.name);
  private readonly engineVersion: string;

  constructor(
    private readonly prisma: PrismaService,
    @Inject('MATCHING_STRATEGIES') _strategies: InvoiceMatchingStrategy[],
    private readonly eventBus: DomainEventBus,
    private readonly config: ConfigService,
    private readonly engine: LineItemMatchingEngine,
    private readonly cfg: CompanyConfigService,
  ) {
    this.engineVersion = this.config.get<string>(
      'MATCHING_ENGINE_VERSION',
      'dev',
    );
  }

  // ────────────────────────────────────────────────────────────
  // Lifecycle / event-bus wiring
  // -----------------------------------------------------------
  onModuleInit() {
    // When Temporal is disabled we subscribe directly to the domain event bus
    const temporalEnabled =
      this.config.get<string>('TEMPORAL_ENABLED') === 'true';
    if (!temporalEnabled) {
      this.eventBus.on(
        'invoiceProcessed',
        async ({
          companyId,
          invoiceId,
        }: {
          companyId: number;
          invoiceId: number;
        }) => {
          await this.handleInvoiceProcessed(companyId, invoiceId);
        },
      );
    }
  }

  // ────────────────────────────────────────────────────────────
  // Public API
  // -----------------------------------------------------------
  /**
   * Entry-point used by Temporal activities or event bus. Returns true when
   * the invoice is fully auto-matched (no manual approval required).
   */
  async attemptMatch(
    invoiceId: number,
    matchingLevel: 1 | 2 | 3 = 3,
  ): Promise<boolean> {
    // Idempotency guard – skip when a report already exists
    const existing = await this.prisma.matchReport.findFirst({
      where: { invoiceId },
    });
    if (existing) {
      this.logger.debug(
        `Invoice ${invoiceId} already matched (report id=${existing.id}); skipping.`,
      );
      return true;
    }

    // Level-1 == manual review, no matching performed
    if (matchingLevel === 1) {
      await this.flagNeedsReview(invoiceId);
      return false;
    }

    const ctx = await this.loadContext(invoiceId, matchingLevel);
    if (!ctx) {
      // Guards inside loadContext already executed required side-effects
      return false;
    }

    const { reportLines, allMatched } = await this.processLines(ctx);
    await this.persistResults(ctx, reportLines, allMatched);

    this.eventBus.emit(allMatched ? 'invoiceMatched' : 'invoiceNeedsApproval', {
      companyId: ctx.companyId,
      invoiceId,
    });

    return allMatched;
  }

  // ────────────────────────────────────────────────────────────
  // Private helpers
  // -----------------------------------------------------------

  /**
   * Loads invoice, PO / RF context and performs early-exit validations.
   * Returns `null` when matching should not continue (after emitting the
   * appropriate events / side-effects to mimic legacy behaviour).
   */
  private async loadContext(
    invoiceId: number,
    matchingLevel: 2 | 3,
  ): Promise<MatchContext | null> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { items: true },
    });
    if (!invoice) {
      this.logger.warn(`Invoice ${invoiceId} not found`);
      return null;
    }

    const companyId = invoice.companyId;
    const vendorId = invoice.vendorId;
    const thresholds = await this.cfg.getThresholds(companyId);
    const matchType: 'TWO_WAY' | 'THREE_WAY' =
      matchingLevel === 2 ? 'TWO_WAY' : 'THREE_WAY';

    this.logger.log(
      `Attempt match: invoice=${invoiceId}, level=${matchingLevel}`,
    );

    // ───────────────────────────────────────────────────
    // Pull linked purchase orders & basic guards
    // --------------------------------------------------
    const poLinks = await this.prisma.invoicePurchaseOrder.findMany({
      where: { invoiceId },
      include: { purchaseOrder: { include: { items: true } } },
    });

    const blanketPo = poLinks.some(
      (l) => l.purchaseOrder.poType?.toLowerCase() === 'blanket',
    );

    if (poLinks.length === 0) {
      await this.prisma.invoice.update({
        where: { id: invoiceId },
        data: { needsReview: true },
      });
      this.eventBus.emit('invoiceNeedsApproval', { companyId, invoiceId });
      return null;
    }

    const vendorMismatch = poLinks.find(
      (l) => l.purchaseOrder.vendorId !== vendorId,
    );
    if (vendorMismatch) {
      await this.flagNeedsReview(invoiceId);
      this.logger.warn(
        `Vendor mismatch for invoice ${invoiceId}: invoice vendor ${vendorId} vs PO ${vendorMismatch.purchaseOrder.vendorId}`,
      );
      this.eventBus.emit('invoiceNeedsApproval', { companyId, invoiceId });
      return null;
    }

    // ───────────────────────────────────────────────────
    // Flatten PO items and basic lookup maps
    // --------------------------------------------------
    const allPoItems: PoItemDto[] = poLinks.flatMap((l) =>
      l.purchaseOrder.items.map((it) => ({
        id: it.id,
        description: it.description,
        productCode: it.productCode || undefined,
        unitPrice: asNumber(it.unitPrice),
        quantity: asNumber(it.quantity),
        matchedQuantity: asNumber(it.matchedQuantity ?? 0),
        requiredDate: (it as any).requiredDate ?? null,
        purchaseOrderId: it.purchaseOrderId,
      })),
    );
    const poIndexMap = new Map<number, number>();
    const poMap = new Map<number, any>(
      poLinks.map((l) => [l.purchaseOrderId, l.purchaseOrder]),
    );
    const poSimple: LineItem[] = allPoItems.map((p: PoItemDto, idx: number) => {
      poIndexMap.set(p.id, idx);
      return {
        description: p.description,
        quantity: asNumber(p.quantity),
        unitPrice: asNumber(p.unitPrice),
        productCode: p.productCode || undefined,
        matchedQuantity: asNumber(p.matchedQuantity ?? 0),
      };
    });

    // ───────────────────────────────────────────────────
    // Receiving file lines (level-3 only)
    // --------------------------------------------------
    let allRfItems: RfItemDto[] = [];
    let rfSimple: LineItem[] | undefined;
    if (matchingLevel === 3) {
      const poIds = poLinks.map((l) => l.purchaseOrderId);
      const rfs = await this.prisma.receivingFile.findMany({
        where: { purchaseOrderId: { in: poIds } },
        include: { items: true },
      });
      allRfItems = rfs.flatMap((rf) =>
        rf.items.map((it) => ({
          id: it.id,
          description: it.description,
          productCode: (it as any).productCode || undefined,
          unitPrice: asNumber(it.unitPrice ?? 0),
          quantity: asNumber(it.quantity),
          matchedQuantity: asNumber(it.matchedQuantity ?? 0),
          requiredDate: (it as any).requiredDate ?? null,
          receivingFileId: it.receivingFileId,
        })),
      );
      rfSimple = allRfItems.map((r: RfItemDto) => ({
        description: r.description,
        quantity: asNumber(r.quantity),
        unitPrice: asNumber(r.unitPrice ?? 0),
        productCode: r.productCode || undefined,
        matchedQuantity: asNumber(r.matchedQuantity ?? 0),
      }));
    }

    // Mutable tracking helpers (shared across line processing)
    const usedPo = new Set<number>();
    const poRemaining = poSimple.map((p) => p.quantity ?? 0);
    const usedRf = new Set<number>();
    const rfRemaining = rfSimple ? rfSimple.map((r) => r.quantity ?? 0) : [];

    return {
      invoice,
      invoiceId,
      companyId,
      vendorId,
      matchType,
      matchingLevel,
      thresholds,
      blanketPo,
      poLinks,
      poSimple,
      allPoItems,
      poIndexMap,
      poMap,
      rfSimple,
      allRfItems,
      usedPo,
      poRemaining,
      usedRf,
      rfRemaining,
    };
  }

  /**
   * Processes a single invoice line and returns the generated MatchReportLine
   * entries along with the quantities matched against PO / RF.
   */
  private async handleLine(
    ctx: MatchContext,
    invItem: InvoiceItemDto,
    thresholds: any,
  ): Promise<{
    lineReports: any[];
    poQtyMatched: number;
    rfQtyMatched: number;
  }> {
    const { companyId, vendorId, matchingLevel, blanketPo } = ctx;

    const invLine: LineItem = {
      description: invItem.description,
      quantity: asNumber(invItem.quantity),
      unitPrice: asNumber(invItem.unitPrice),
      productCode: invItem.productCode || undefined,
    };

    let poRes: any = null;
    let rfRes: any = null;
    let poItemId: number | null = null;
    let rfItemId: number | null = null;

    // --------------------------------------------------
    // 1. Attempt PO match (always for two/three-way)
    // --------------------------------------------------
    if (ctx.poSimple.length) {
      const candidates = buildCandidates(ctx.poSimple, {
        used: ctx.usedPo,
        remaining: ctx.poRemaining,
        requestQty: invLine.quantity,
        partialOk: blanketPo,
      });
      poRes = await this.engine.matchOne(
        invLine,
        candidates,
        new Map(),
        companyId,
        vendorId,
      );
      if (poRes.candidateIndex !== null) {
        const matchIdx = poRes.candidateIndex;
        const poItem = ctx.allPoItems[matchIdx];
        poItemId = poItem.id;
      }
    }

    // --------------------------------------------------
    // 2. Attempt Receiving File match (three-way only)
    // --------------------------------------------------
    if (matchingLevel === 3 && ctx.rfSimple && ctx.rfSimple.length) {
      const candidates = buildCandidates(ctx.rfSimple, {
        used: ctx.usedRf,
        remaining: ctx.rfRemaining,
        requestQty: invLine.quantity,
        partialOk: blanketPo,
      });
      rfRes = await this.engine.matchOne(
        invLine,
        candidates,
        new Map(),
        companyId,
        vendorId,
      );
      if (rfRes.candidateIndex !== null) {
        const matchIdx = rfRes.candidateIndex;
        const rfItem = ctx.allRfItems[matchIdx];
        rfItemId = rfItem.id;

        const canSplit =
          ctx.rfSimple[matchIdx].quantity !== undefined &&
          ctx.rfSimple[matchIdx].quantity > 0;
        if (canSplit) {
          ctx.rfRemaining[matchIdx] -= invLine.quantity;
          if (ctx.rfRemaining[matchIdx] <= 0) ctx.usedRf.add(matchIdx);
        } else {
          ctx.usedRf.add(matchIdx);
        }
      }
    }

    // --------------------------------------------------
    // 3. Quantity accounting & blanket allocation handling
    // --------------------------------------------------
    let poQtyMatch = 0;
    let rfQtyMatch = 0;
    const blanketReports: any[] = [];

    if (poRes && poRes.candidateIndex !== null) {
      const poItem = ctx.allPoItems[poRes.candidateIndex];
      const po = ctx.poMap.get(poItem.purchaseOrderId);
      const isBlanket = po?.poType?.toLowerCase().includes('blanket');

      if (isBlanket) {
        const schedLines: SchedLine[] = po.items.filter(
          (l: any) =>
            l.productCode === poItem.productCode &&
            l.description === poItem.description,
        );

        const priceChecker = (line: SchedLine): boolean => {
          const allowedDiff = Math.max(
            thresholds.priceToleranceAbs,
            (thresholds.priceTolerancePct / 100) * line.unitPrice,
          );
          return Math.abs(invLine.unitPrice - line.unitPrice) <= allowedDiff;
        };

        const allocRes = allocateBlanketLines({
          lines: schedLines,
          qtyNeeded: invLine.quantity,
          priceCheck: priceChecker,
          onConsume: (line, qty) => {
            const idxSched = ctx.poIndexMap.get(line.id);
            if (idxSched !== undefined) {
              const canSplit =
                ctx.poSimple[idxSched].quantity !== undefined &&
                ctx.poSimple[idxSched].quantity > 0;
              if (canSplit) {
                ctx.poRemaining[idxSched] -= qty;
                if (ctx.poRemaining[idxSched] <= 0) ctx.usedPo.add(idxSched);
              } else {
                ctx.usedPo.add(idxSched);
              }
            }
          },
        });

        for (const c of allocRes.consumed) {
          blanketReports.push({
            invoiceItemId: invItem.id,
            poItemId: c.line.id,
            rfItemId,
            matchMethod: (poRes.method ?? 'none').toString(),
            priceDelta: invLine.unitPrice - c.line.unitPrice,
            qtyDelta: invLine.quantity - c.line.quantity,
            status: allocRes.qtyRemainingNeed === 0 ? 'match' : 'partial',
            poQtyMatch: c.consumedQty,
            rfQtyMatch,
            matchType: ctx.matchType,
            matchScore: poRes.score ?? 0,
            matchingEngineVersion: this.engineVersion,
            lineLevelToleranceUsed: thresholds.priceTolerancePct,
          });
        }

        poQtyMatch = allocRes.qtyMatched;

        if (allocRes.priceVariance && allocRes.violatedLine) {
          blanketReports.push({
            invoiceItemId: invItem.id,
            poItemId: allocRes.violatedLine.id,
            rfItemId,
            matchMethod: 'none',
            priceDelta: invLine.unitPrice - allocRes.violatedLine.unitPrice,
            qtyDelta: invLine.quantity - poQtyMatch,
            status: poQtyMatch > 0 ? 'partial' : 'none',
            poQtyMatch: 0,
            rfQtyMatch,
            matchType: ctx.matchType,
            matchScore: 0,
            matchingEngineVersion: this.engineVersion,
            lineLevelToleranceUsed: thresholds.priceTolerancePct,
          });
        }
      } else {
        const remaining =
          asNumber(poItem.quantity) - asNumber(poItem.matchedQuantity ?? 0);
        if (remaining > 0) {
          poQtyMatch = Math.min(invLine.quantity, remaining);
          const canSplit =
            ctx.poSimple[poRes.candidateIndex].quantity !== undefined &&
            ctx.poSimple[poRes.candidateIndex].quantity > 0;
          if (canSplit) {
            ctx.poRemaining[poRes.candidateIndex] -= poQtyMatch;
            if (ctx.poRemaining[poRes.candidateIndex] <= 0)
              ctx.usedPo.add(poRes.candidateIndex);
          } else {
            ctx.usedPo.add(poRes.candidateIndex);
          }
        } else {
          // Already fully consumed – invalidate candidate
          poRes.candidateIndex = null;
          poItemId = null;
        }
      }
    }

    if (rfRes && rfRes.candidateIndex !== null) {
      const rfItem = ctx.allRfItems[rfRes.candidateIndex];
      const remaining =
        asNumber(rfItem.quantity) - asNumber(rfItem.matchedQuantity ?? 0);
      if (remaining > 0) {
        if (blanketPo) {
          const matchKey = (item: any) =>
            `${item.productCode ?? ''}|${item.description}`;
          const targetKey = matchKey(rfItem);
          const schedLines: SchedLine[] = ctx.allRfItems.filter(
            (i: any) => matchKey(i) === targetKey,
          );

          const allocRes = allocateBlanketLines({
            lines: schedLines,
            qtyNeeded: invLine.quantity,
            onConsume: (line, qty) => {
              const idx = ctx.allRfItems.indexOf(line as RfItemDto);
              if (idx !== -1) {
                const canSplit =
                  ctx.rfSimple![idx].quantity !== undefined &&
                  ctx.rfSimple![idx].quantity > 0;
                if (canSplit) {
                  ctx.rfRemaining[idx] -= qty;
                  if (ctx.rfRemaining[idx] <= 0) ctx.usedRf.add(idx);
                } else {
                  ctx.usedRf.add(idx);
                }
              }
            },
          });

          for (const c of allocRes.consumed) {
            blanketReports.push({
              invoiceItemId: invItem.id,
              poItemId,
              rfItemId: c.line.id,
              matchMethod: (rfRes.method ?? 'none').toString(),
              priceDelta: invLine.unitPrice - (c.line.unitPrice ?? 0),
              qtyDelta: invLine.quantity - c.line.quantity,
              status: allocRes.qtyRemainingNeed === 0 ? 'match' : 'partial',
              poQtyMatch,
              rfQtyMatch: c.consumedQty,
              matchType: ctx.matchType,
              matchScore: rfRes.score ?? 0,
              matchingEngineVersion: this.engineVersion,
              lineLevelToleranceUsed: thresholds.priceTolerancePct,
            });
          }

          rfQtyMatch = allocRes.qtyMatched;
          if (allocRes.qtyRemainingNeed > 0) {
            rfRes.candidateIndex = null;
          }
        } else {
          rfQtyMatch = Math.min(invLine.quantity, remaining);
        }
      } else {
        rfRes.candidateIndex = null;
        rfItemId = null;
      }
    }

    // --------------------------------------------------
    // 4. Build final report line(s)
    // --------------------------------------------------
    const chosen = poRes && poRes.candidateIndex !== null ? poRes : rfRes;

    const priceDelta =
      chosen && chosen.candidateIndex !== null
        ? invLine.unitPrice -
          (poRes && poRes.candidateIndex !== null
            ? ctx.poSimple[poRes.candidateIndex].unitPrice
            : ctx.rfSimple![rfRes.candidateIndex].unitPrice)
        : null;

    const qtyDelta =
      chosen && chosen.candidateIndex !== null
        ? invLine.quantity -
          (poRes && poRes.candidateIndex !== null
            ? ctx.poSimple[poRes.candidateIndex].quantity
            : ctx.rfSimple![rfRes.candidateIndex].quantity)
        : null;

    let status: 'match' | 'partial' | 'none' = 'none';
    const poMatched = poRes && poRes.candidateIndex !== null;
    const rfMatched = rfRes && rfRes.candidateIndex !== null;
    const poFull = poMatched && poQtyMatch >= invLine.quantity;
    const rfFull = rfMatched && rfQtyMatch >= invLine.quantity;

    if (matchingLevel === 2) {
      status = poFull ? 'match' : poMatched ? 'partial' : 'none';
    } else {
      status =
        poFull && rfFull
          ? 'match'
          : poMatched || rfMatched
            ? 'partial'
            : 'none';
    }

    const finalReports = blanketReports.length
      ? blanketReports
      : [
          {
            invoiceItemId: invItem.id,
            poItemId,
            rfItemId,
            matchMethod: (chosen?.method ?? 'none').toString(),
            priceDelta,
            qtyDelta,
            status,
            poQtyMatch,
            rfQtyMatch,
            matchType: ctx.matchType,
            matchScore: chosen?.score ?? 0,
            matchingEngineVersion: this.engineVersion,
            lineLevelToleranceUsed: thresholds.priceTolerancePct,
          },
        ];

    return {
      lineReports: finalReports,
      poQtyMatched: poQtyMatch,
      rfQtyMatched: rfQtyMatch,
    };
  }

  /**
   * Iterates all invoice lines and aggregates results from handleLine().
   */
  private async processLines(
    ctx: MatchContext,
  ): Promise<{ reportLines: any[]; allMatched: boolean }> {
    const reportLines: any[] = [];
    const matchedTotals = new Map<number, number>();

    for (const invItem of ctx.invoice.items) {
      const { lineReports, poQtyMatched, rfQtyMatched } = await this.handleLine(
        ctx,
        invItem,
        ctx.thresholds,
      );
      reportLines.push(...lineReports);
      matchedTotals.set(
        invItem.id,
        (matchedTotals.get(invItem.id) || 0) + poQtyMatched + rfQtyMatched,
      );
    }

    let allMatched = true;
    for (const item of ctx.invoice.items) {
      const matched = matchedTotals.get(item.id) || 0;
      if (matched < asNumber(item.quantity)) {
        allMatched = false;
        break;
      }
    }

    return { reportLines, allMatched };
  }

  /**
   * Persists match report, line consumptions and invoice flags in a single
   * database transaction.
   */
  private async persistResults(
    ctx: MatchContext,
    reportLines: any[],
    allMatched: boolean,
  ): Promise<void> {
    const { invoiceId, matchType, thresholds } = ctx;

    await this.prisma.$transaction(async (tx) => {
      // 1. Create MatchReport header + lines
      const reportScore = reportLines.length
        ? reportLines.reduce((s, l) => s + (l.matchScore ?? 0), 0) /
          reportLines.length
        : 0;

      await tx.matchReport.create({
        data: {
          invoiceId,
          matchType,
          matchScore: reportScore,
          matchingEngineVersion: this.engineVersion,
          lineLevelToleranceUsed: thresholds.priceTolerancePct,
          lines: { create: reportLines },
        },
      });

      // 2. Record consumption deltas
      for (const line of reportLines) {
        if (line.poItemId && line.poQtyMatch > 0) {
          await tx.purchaseOrderItem.update({
            where: { id: line.poItemId },
            data: { matchedQuantity: { increment: line.poQtyMatch } },
          });
          await tx.lineConsumption.create({
            data: {
              invoiceId,
              invoiceItemId: line.invoiceItemId,
              poItemId: line.poItemId,
              consumedQuantity: line.poQtyMatch,
            },
          });
        }
        if (line.rfItemId && line.rfQtyMatch > 0) {
          await tx.receivingFileItem.update({
            where: { id: line.rfItemId },
            data: { matchedQuantity: { increment: line.rfQtyMatch } },
          });
          await tx.lineConsumption.create({
            data: {
              invoiceId,
              invoiceItemId: line.invoiceItemId,
              rfItemId: line.rfItemId,
              consumedQuantity: line.rfQtyMatch,
            },
          });
        }
      }

      // 3. Update invoice review flag
      await tx.invoice.update({
        where: { id: invoiceId },
        data: { needsReview: !allMatched },
      });
    });
  }

  // ────────────────────────────────────────────────────────────
  // Misc helpers / delegates
  // -----------------------------------------------------------
  async flagNeedsReview(invoiceId: number): Promise<void> {
    await this.prisma.invoice.update({
      where: { id: invoiceId },
      data: { needsReview: true },
    });
  }

  private async handleInvoiceProcessed(
    companyId: number,
    invoiceId: number,
  ): Promise<boolean> {
    this.logger.log(
      `Invoice processed: company=${companyId}, invoice=${invoiceId}`,
    );
    return this.attemptMatch(invoiceId, 3);
  }

  async refreshThresholdCache(companyId: number): Promise<void> {
    await this.cfg.refreshMatchingThresholds(companyId);
    this.logger.debug(`refreshThresholdCache(${companyId}) – refreshed`);
  }
}
