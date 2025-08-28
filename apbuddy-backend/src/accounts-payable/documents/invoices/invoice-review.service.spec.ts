import { Test, TestingModule } from '@nestjs/testing';
import { InvoiceReviewService } from './invoice-review.service';
import { PrismaService } from '@/prisma/prisma.service';

describe('InvoiceReviewService', () => {
  let service: InvoiceReviewService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      invoice: { findUnique: jest.fn(), update: jest.fn() },
      invoiceItem: { deleteMany: jest.fn(), createMany: jest.fn() },
      $transaction: jest.fn().mockImplementation(async (fn: any) => {
        const tx = {
          invoice: prisma.invoice,
          invoiceItem: prisma.invoiceItem,
        } as any;
        await fn(tx);
      }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [InvoiceReviewService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get(InvoiceReviewService);
  });

  it('updates invoice and items', async () => {
    prisma.invoice.findUnique.mockResolvedValue({ id: 5 });
    const dto: any = {
      invoiceNumber: 'A',
      invoiceDate: new Date().toISOString(),
      lineItems: [{ description: 'd', quantity: 1, unitPrice: 2 }],
    };
    const res = await service.reviewInvoice(5, dto);
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(prisma.invoice.update).toHaveBeenCalled();
    expect(prisma.invoiceItem.deleteMany).toHaveBeenCalledWith({ where: { invoiceId: 5 } });
    expect(prisma.invoiceItem.createMany).toHaveBeenCalled();
    expect(res).toEqual({ success: true });
  });
});
