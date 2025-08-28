import { InvoiceToleranceService } from './invoice-tolerance.service';

class MockPrisma {
  invoice = { findUnique: jest.fn(), update: jest.fn() };
  purchaseOrder = { findFirst: jest.fn() };
  vendor = { findUnique: jest.fn() };
}

describe('InvoiceToleranceService', () => {
  let svc: InvoiceToleranceService;
  let prisma: MockPrisma;

  beforeEach(() => {
    prisma = new MockPrisma();
    const cfg = {
      getThresholds: jest.fn().mockResolvedValue({
        lineTotalTolerancePct: 5,
        invoiceTotalTolerancePct: 5,
        overReceivedPct: 0,
        underReceivedPct: 0,
        dateToleranceDays: 2,
      }),
    } as any;
    svc = new InvoiceToleranceService(prisma as any, cfg);
  });

  it('clears review when difference within percentage tolerance', async () => {
    prisma.invoice.findUnique.mockResolvedValue({
      id: 1,
      purchaseOrderNumber: 'PO1',
      totalAmount: 105,
      items: [{ description: 'A', quantity: 1, unitPrice: 100 }],
    });
    prisma.purchaseOrder.findFirst.mockResolvedValue({
      totalAmount: 100,
      items: [{ description: 'A', quantity: 1, unitPrice: 100 }],
    });
    prisma.vendor.findUnique.mockResolvedValue({
      toleranceType: 'PERCENTAGE',
      toleranceValue: 10,
    });

    await svc.apply(1, 2, 1);

    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { needsReview: false },
    });
  });

  it('flags review when difference exceeds absolute tolerance', async () => {
    prisma.invoice.findUnique.mockResolvedValue({
      id: 2,
      purchaseOrderNumber: 'PO2',
      totalAmount: 108,
      items: [{ description: 'A', quantity: 1, unitPrice: 100 }],
    });
    prisma.purchaseOrder.findFirst.mockResolvedValue({
      totalAmount: 100,
      items: [{ description: 'A', quantity: 1, unitPrice: 100 }],
    });
    prisma.vendor.findUnique.mockResolvedValue({
      toleranceType: 'ABSOLUTE',
      toleranceValue: 5,
    });

    await svc.apply(1, 3, 2);

    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: 2 },
      data: { needsReview: true },
    });
  });

  it('clears review when totals within company tolerance', async () => {
    prisma.invoice.findUnique.mockResolvedValue({
      id: 4,
      purchaseOrderNumber: 'PO4',
      totalAmount: 102,
      items: [{ description: 'A', quantity: 1, unitPrice: 102 }],
    });
    prisma.purchaseOrder.findFirst.mockResolvedValue({
      totalAmount: 100,
      purchaseOrderDate: new Date(),
      items: [{ description: 'A', quantity: 1, unitPrice: 100 }],
    });
    prisma.vendor.findUnique.mockResolvedValue({
      toleranceType: 'ABSOLUTE',
      toleranceValue: 1,
    });

    await svc.apply(1, 3, 4);

    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: 4 },
      data: { needsReview: false },
    });
  });

  it('flags review when invoice date outside tolerance', async () => {
    prisma.invoice.findUnique.mockResolvedValue({
      id: 3,
      purchaseOrderNumber: 'PO3',
      totalAmount: 100,
      invoiceDate: new Date('2024-05-05'),
      items: [{ description: 'A', quantity: 1, unitPrice: 100 }],
    });
    prisma.purchaseOrder.findFirst.mockResolvedValue({
      totalAmount: 100,
      purchaseOrderDate: new Date('2024-04-01'),
      items: [{ description: 'A', quantity: 1, unitPrice: 100 }],
    });
    prisma.vendor.findUnique.mockResolvedValue({
      toleranceType: 'ABSOLUTE',
      toleranceValue: 10,
    });

    await svc.apply(1, 3, 3);

    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: 3 },
      data: { needsReview: true },
    });
  });
});
