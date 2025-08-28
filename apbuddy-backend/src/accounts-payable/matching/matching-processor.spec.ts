import { MatchingProcessor } from './matching-processor';

// Minimal mock of a DomainEventBus
class MockEventBus {
  on = jest.fn();
  emit = jest.fn();
}
// Minimal mock of PrismaService
class MockPrismaService {
  invoice = { findUnique: jest.fn(), update: jest.fn() };
  purchaseOrder = { findFirst: jest.fn() };
  // Support many-to-many link between invoices and POs
  invoicePurchaseOrder = { findMany: jest.fn() };
  // Receiving files may be fetched as findMany for multi-PO support
  receivingFile = { findMany: jest.fn(), findFirst: jest.fn() };
  // Prisma transaction support
  $transaction = jest.fn().mockImplementation(async (fn: any) => fn(this));
  // PO and RF item updates for matchedQuantity
  purchaseOrderItem = { update: jest.fn() };
  receivingFileItem = { update: jest.fn() };
  // Consumption records
  lineConsumption = { create: jest.fn() };
  // MatchReport persistence
  matchReport = { create: jest.fn(), findFirst: jest.fn() };
  vendor = { findUnique: jest.fn() };
}

// Minimal mock for strategies
class MockStrategy {
  type = 'THREE_WAY';
  match = jest.fn();
}

describe('MatchingProcessor', () => {
  let processor: MatchingProcessor;
  let prisma: MockPrismaService;
  let strategies: MockStrategy[];
  let eventBus: MockEventBus;
  // engineStub needs broader scope for assertions
  let engineStub: any;
  let cfg: any;

  beforeEach(() => {
    prisma = new MockPrismaService();
    strategies = [new MockStrategy() as any];
    eventBus = new MockEventBus();
    // Stub ConfigService to signal Temporal disabled for in-memory matching
    // Stub ConfigService and CompanyConfigService
    const config = { get: jest.fn().mockReturnValue(false) } as any;
    cfg = {
      refresh: jest.fn(),
      getThresholds: jest.fn().mockResolvedValue({
        fuzzyThreshold: 0.8,
        tokenSetThreshold: 0.8,
        embedSimilarityThreshold: 0.85,
        overallMinConfidenceScore: 0.7,
        priceTolerancePct: 2,
        priceToleranceAbs: 0.1,
        qtyTolerancePct: 5,
      }),
    } as any;
    // Minimal stub for LineItemMatchingEngine (only matchOne used)
    engineStub = {
      matchOne: jest
        .fn()
        .mockResolvedValue({ candidateIndex: 0, method: 'exact', score: 1 }),
    } as any;

    processor = new MatchingProcessor(
      prisma as any,
      strategies as any,
      eventBus as any,
      config,
      engineStub,
      cfg,
    );
    jest.clearAllMocks();
  });

  it('invokes strategy.match for invoiceProcessed event', async () => {
    const companyId = 1;
    const invoiceId = 10;
    // stub invoice header and items
    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      items: [{ id: 1, description: 'D', quantity: 1, unitPrice: 2 }],
      purchaseOrderNumber: 'PO1',
      companyId: companyId,
      vendorId: 5,
    });
    // stub invoicePurchaseOrder link and underlying PO items
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 100,
        purchaseOrder: {
          vendorId: 5,
          items: [
            {
              id: 11,
              description: 'D',
              quantity: 1,
              unitPrice: 2,
              productCode: undefined,
            },
          ],
        },
      },
    ]);
    // stub PO record (if ever called directly)
    prisma.purchaseOrder.findFirst.mockResolvedValue({
      items: [{ id: 11, description: 'D', quantity: 1, unitPrice: 2 }],
    });
    // stub receivingFile.findMany to return matching item for PO
    prisma.receivingFile.findMany.mockResolvedValue([
      {
        id: 200,
        items: [{ id: 21, description: 'D', quantity: 1, unitPrice: 2 }],
      },
    ]);
    // stub receivingFile.findFirst for backward compatibility tests
    prisma.receivingFile.findFirst.mockResolvedValue({
      items: [{ id: 21, description: 'D', quantity: 1 }],
    });
    prisma.vendor.findUnique.mockResolvedValue({
      toleranceType: 'PERCENTAGE',
      toleranceValue: 0,
    });
    // Ensure strategy type matches code (uses 'THREE_WAY')
    strategies[0].type = 'THREE_WAY';
    // Directly invoke handler instead of EventEmitter (emits not awaited)
    await processor['handleInvoiceProcessed'](companyId, invoiceId);
    expect(engineStub.matchOne).toHaveBeenCalled();
    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: invoiceId },
      data: { needsReview: false },
    });
  });

  it('performs two-way matching and emits invoiceMatched', async () => {
    const companyId = 2;
    const invoiceId = 20;

    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      items: [{ id: 1, description: 'A', quantity: 1, unitPrice: 5 }],
      purchaseOrderNumber: 'PO2',
      companyId,
      vendorId: 5,
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 101,
        purchaseOrder: {
          vendorId: 5,
          items: [{ id: 31, description: 'A', quantity: 1, unitPrice: 5 }],
        },
      },
    ]);
    prisma.receivingFile.findMany.mockResolvedValue([]);

    await processor.attemptMatch(invoiceId, 2);

    expect(prisma.receivingFile.findMany).not.toHaveBeenCalled();
    expect(eventBus.emit).toHaveBeenCalledWith('invoiceMatched', {
      companyId,
      invoiceId,
    });
    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: invoiceId },
      data: { needsReview: false },
    });
  });

  it('handles three-way matching with RF price missing', async () => {
    const companyId = 3;
    const invoiceId = 30;

    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      items: [{ id: 2, description: 'B', quantity: 2, unitPrice: 3 }],
      purchaseOrderNumber: 'PO3',
      companyId,
      vendorId: 6,
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 102,
        purchaseOrder: {
          vendorId: 6,
          items: [{ id: 41, description: 'B', quantity: 2, unitPrice: 3 }],
        },
      },
    ]);
    prisma.receivingFile.findMany.mockResolvedValue([
      {
        id: 300,
        items: [{ id: 51, description: 'B', quantity: 2, unitPrice: null }],
      },
    ]);

    await processor.attemptMatch(invoiceId, 3);

    // Second call uses RF candidates; ensure unitPrice was normalised to 0
    const rfCandidates = engineStub.matchOne.mock.calls[1][1];
    expect(rfCandidates[0].unitPrice).toBe(0);
    expect(eventBus.emit).toHaveBeenCalledWith('invoiceMatched', {
      companyId,
      invoiceId,
    });
    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: invoiceId },
      data: { needsReview: false },
    });
  });

  it('emits invoiceNeedsApproval when not all items match', async () => {
    const companyId = 4;
    const invoiceId = 40;

    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      items: [
        { id: 3, description: 'C1', quantity: 1, unitPrice: 1 },
        { id: 4, description: 'C2', quantity: 1, unitPrice: 1 },
      ],
      purchaseOrderNumber: 'PO4',
      companyId,
      vendorId: 7,
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 103,
        purchaseOrder: {
          vendorId: 7,
          items: [
            { id: 61, description: 'C1', quantity: 1, unitPrice: 1 },
            { id: 62, description: 'C2', quantity: 1, unitPrice: 1 },
          ],
        },
      },
    ]);

    engineStub.matchOne
      .mockResolvedValueOnce({ candidateIndex: 0, method: 'exact', score: 1 })
      .mockResolvedValueOnce({
        candidateIndex: null,
        method: 'none',
        score: 0,
      });

    await processor.attemptMatch(invoiceId, 2);

    expect(eventBus.emit).toHaveBeenCalledWith('invoiceNeedsApproval', {
      companyId,
      invoiceId,
    });
    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: invoiceId },
      data: { needsReview: true },
    });
  });

  it('flags invoice when PO vendorId mismatches', async () => {
    const companyId = 5;
    const invoiceId = 50;

    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      items: [],
      purchaseOrderNumber: 'PO5',
      companyId,
      vendorId: 7,
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      { purchaseOrderId: 110, purchaseOrder: { vendorId: 8, items: [] } },
    ]);

    const result = await processor.attemptMatch(invoiceId, 2);

    expect(result).toBe(false);
    expect(eventBus.emit).toHaveBeenCalledWith('invoiceNeedsApproval', {
      companyId,
      invoiceId,
    });
    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: invoiceId },
      data: { needsReview: true },
    });
    expect(engineStub.matchOne).not.toHaveBeenCalled();
  });

  it('skips PO lines with no remaining quantity', async () => {
    const companyId = 5;
    const invoiceId = 50;

    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      items: [{ id: 5, description: 'X', quantity: 2, unitPrice: 1 }],
      purchaseOrderNumber: 'PO5',
      companyId,
      vendorId: 8,
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 104,
        purchaseOrder: {
          items: [
            {
              id: 71,
              description: 'X',
              quantity: 2,
              unitPrice: 1,
              matchedQuantity: 2,
            },
          ],
        },
      },
    ]);
    prisma.receivingFile.findMany.mockResolvedValue([]);

    const result = await processor.attemptMatch(invoiceId, 2);

    expect(result).toBe(false);
    expect(prisma.purchaseOrderItem.update).not.toHaveBeenCalled();
    expect(eventBus.emit).toHaveBeenCalledWith('invoiceNeedsApproval', {
      companyId,
      invoiceId,
    });
  });

  it('partially allocates when remaining quantity is insufficient', async () => {
    const companyId = 6;
    const invoiceId = 60;

    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      items: [{ id: 6, description: 'Y', quantity: 5, unitPrice: 1 }],
      purchaseOrderNumber: 'PO6',
      companyId,
      vendorId: 9,
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 105,
        purchaseOrder: {
          vendorId: 9,
          items: [
            {
              id: 81,
              description: 'Y',
              quantity: 5,
              unitPrice: 1,
              matchedQuantity: 3,
            },
          ],
        },
      },
    ]);
    prisma.receivingFile.findMany.mockResolvedValue([]);

    // Explicitly mock the matchOne to return a match for this test case
    engineStub.matchOne.mockResolvedValueOnce({
      candidateIndex: 0,
      method: 'exact',
      score: 1,
    });

    await processor.attemptMatch(invoiceId, 2);

    expect(prisma.purchaseOrderItem.update).toHaveBeenCalledWith({
      where: { id: 81 },
      data: { matchedQuantity: { increment: 2 } },
    });
    expect(eventBus.emit).toHaveBeenCalledWith('invoiceNeedsApproval', {
      companyId,
      invoiceId,
    });
  });

  it('loadContext aborts on vendor mismatch', async () => {
    const companyId = 12;
    const invoiceId = 99;

    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      items: [],
      companyId,
      vendorId: 7,
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      { purchaseOrderId: 111, purchaseOrder: { vendorId: 8, items: [] } },
    ]);

    const ctx = await processor['loadContext'](invoiceId, 2);

    expect(ctx).toBeNull();
    expect(eventBus.emit).toHaveBeenCalledWith('invoiceNeedsApproval', {
      companyId,
      invoiceId,
    });
    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: invoiceId },
      data: { needsReview: true },
    });
  });

  it('handles price tolerance at the edge', async () => {
    const companyId = 13;
    const invoiceId = 100;
    const invItem = { id: 1, description: 'Edge', quantity: 5, unitPrice: 11 };

    cfg.getThresholds.mockResolvedValueOnce({
      fuzzyThreshold: 0.8,
      tokenSetThreshold: 0.8,
      embedSimilarityThreshold: 0.85,
      overallMinConfidenceScore: 0.7,
      priceTolerancePct: 10,
      priceToleranceAbs: 0,
      qtyTolerancePct: 5,
    });

    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      companyId,
      vendorId: 5,
      items: [invItem],
    });
    const poItem = {
      id: 90,
      description: 'Edge',
      quantity: 5,
      unitPrice: 10,
      matchedQuantity: 0,
      requiredDate: '2024-01-01',
      purchaseOrderId: 500,
    };
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 500,
        purchaseOrder: { vendorId: 5, poType: 'BLANKET', items: [poItem] },
      },
    ]);

    const ctx: any = await processor['loadContext'](invoiceId, 2);
    const res = await processor['handleLine'](ctx, invItem, ctx!.thresholds);

    expect(res.poQtyMatched).toBe(5);
    expect(res.lineReports[0].status).toBe('match');
    expect(res.lineReports[0].priceDelta).toBeCloseTo(1);
  });
});
