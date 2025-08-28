/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access */
import { MatchingProcessor } from './matching-processor';

class MockEventBus {
  on = jest.fn();
  emit = jest.fn();
}
class MockPrismaService {
  invoice = { findUnique: jest.fn(), update: jest.fn() };
  purchaseOrder = { findFirst: jest.fn() };
  invoicePurchaseOrder = { findMany: jest.fn() };
  receivingFile = { findMany: jest.fn(), findFirst: jest.fn() };
  $transaction = jest.fn().mockImplementation((fn: any) => fn(this));
  purchaseOrderItem = { update: jest.fn() };
  receivingFileItem = { update: jest.fn() };
  lineConsumption = { create: jest.fn() };
  matchReport = {
    create: jest.fn(),
    findFirst: jest.fn(),
  };
  vendor = { findUnique: jest.fn() };
}
class MockStrategy {
  type = 'THREE_WAY';
  match = jest.fn();
}

describe('MatchingProcessor blanket PO', () => {
  let processor: any;
  let prisma: MockPrismaService;
  let eventBus: MockEventBus;
  let engineStub: any;

  beforeEach(() => {
    prisma = new MockPrismaService();
    eventBus = new MockEventBus();
    const config = { get: jest.fn().mockReturnValue(false) } as any;
    const cfg = {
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
    engineStub = {
      matchOne: jest
        .fn()
        .mockResolvedValue({ candidateIndex: 0, method: 'exact', score: 1 }),
    };
    processor = new MatchingProcessor(
      prisma as any,
      [new MockStrategy() as any],
      eventBus as any,
      config,
      engineStub,
      cfg,
    );
    jest.clearAllMocks();
  });

  it('allocates across multiple schedule lines', async () => {
    const companyId = 7;
    const invoiceId = 70;
    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      companyId,
      vendorId: 5,
      items: [{ id: 1, description: 'A', quantity: 5, unitPrice: 10 }],
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 200,
        purchaseOrder: {
          vendorId: 5,
          poType: 'BLANKET',
          items: [
            {
              id: 10,
              description: 'A',
              quantity: 3,
              unitPrice: 10,
              requiredDate: '2024-01-01',
              matchedQuantity: 0,
            },
            {
              id: 11,
              description: 'A',
              quantity: 3,
              unitPrice: 10,
              requiredDate: '2024-02-01',
              matchedQuantity: 0,
            },
          ],
        },
      },
    ]);
    prisma.receivingFile.findMany.mockResolvedValue([]);

    await processor.attemptMatch(invoiceId, 2);

    expect(prisma.purchaseOrderItem.update).toHaveBeenCalled();
    expect(eventBus.emit).toHaveBeenCalled();
    expect(prisma.invoice.update).toHaveBeenCalled();
  });

  it('flags over consumption when quantity exceeds blanket total', async () => {
    const companyId = 8;
    const invoiceId = 71;
    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      companyId,
      vendorId: 5,
      items: [{ id: 1, description: 'A', quantity: 7, unitPrice: 10 }],
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 201,
        purchaseOrder: {
          vendorId: 5,
          poType: 'BLANKET',
          items: [
            {
              id: 20,
              description: 'A',
              quantity: 3,
              unitPrice: 10,
              requiredDate: '2024-01-01',
              matchedQuantity: 0,
            },
            {
              id: 21,
              description: 'A',
              quantity: 2,
              unitPrice: 10,
              requiredDate: '2024-02-01',
              matchedQuantity: 0,
            },
          ],
        },
      },
    ]);
    prisma.receivingFile.findMany.mockResolvedValue([]);

    await processor.attemptMatch(invoiceId, 2);

    expect(prisma.purchaseOrderItem.update).toHaveBeenCalled();
    expect(eventBus.emit).toHaveBeenCalledWith('invoiceNeedsApproval', {
      companyId,
      invoiceId,
    });
    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: invoiceId },
      data: { needsReview: true },
    });
  });

  it('flags price variance across blanket schedule lines', async () => {
    const companyId = 9;
    const invoiceId = 72;
    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      companyId,
      vendorId: 5,
      items: [{ id: 1, description: 'A', quantity: 5, unitPrice: 10 }],
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 202,
        purchaseOrder: {
          vendorId: 5,
          poType: 'BLANKET',
          items: [
            {
              id: 30,
              description: 'A',
              quantity: 3,
              unitPrice: 10,
              requiredDate: '2024-01-01',
              matchedQuantity: 0,
            },
            {
              id: 31,
              description: 'A',
              quantity: 3,
              unitPrice: 15,
              requiredDate: '2024-02-01',
              matchedQuantity: 0,
            },
          ],
        },
      },
    ]);
    prisma.receivingFile.findMany.mockResolvedValue([]);

    await processor.attemptMatch(invoiceId, 2);

    expect(prisma.purchaseOrderItem.update).toHaveBeenCalledTimes(1);
    expect(eventBus.emit).toHaveBeenCalledWith('invoiceNeedsApproval', {
      companyId,
      invoiceId,
    });
    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: invoiceId },
      data: { needsReview: true },
    });
  });

  it('detects blanket PO regardless of poType casing', async () => {
    const companyId = 10;
    const invoiceId = 73;
    prisma.invoice.findUnique.mockResolvedValue({
      id: invoiceId,
      companyId,
      vendorId: 5,
      items: [{ id: 1, description: 'A', quantity: 1, unitPrice: 10 }],
    });
    prisma.invoicePurchaseOrder.findMany.mockResolvedValue([
      {
        purchaseOrderId: 203,
        purchaseOrder: {
          vendorId: 5,
          poType: 'bLaNkEt',
          items: [
            {
              id: 40,
              description: 'A',
              quantity: 1,
              unitPrice: 10,
              requiredDate: '2024-01-01',
              matchedQuantity: 0,
            },
          ],
        },
      },
    ]);
    prisma.receivingFile.findMany.mockResolvedValue([]);

    await processor.attemptMatch(invoiceId, 2);

    expect(prisma.purchaseOrderItem.update).toHaveBeenCalled();
    expect(eventBus.emit).toHaveBeenCalled();
  });
});
