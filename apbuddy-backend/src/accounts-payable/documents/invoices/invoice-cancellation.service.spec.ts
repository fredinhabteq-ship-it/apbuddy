import { Test, TestingModule } from '@nestjs/testing';
import { InvoiceCancellationService } from './invoice-cancellation.service';
import { PrismaService } from '@/prisma/prisma.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';

describe('InvoiceCancellationService', () => {
  let service: InvoiceCancellationService;
  let prisma: any;
  let bus: any;

  beforeEach(async () => {
    prisma = {
      invoice: { findUnique: jest.fn(), update: jest.fn() },
      lineConsumption: { findMany: jest.fn().mockResolvedValue([]), updateMany: jest.fn() },
      purchaseOrderItem: { update: jest.fn() },
      receivingFileItem: { update: jest.fn() },
      $transaction: jest.fn().mockImplementation(async (fn: any) => {
        const tx = {
          lineConsumption: prisma.lineConsumption,
          purchaseOrderItem: prisma.purchaseOrderItem,
          receivingFileItem: prisma.receivingFileItem,
          invoice: prisma.invoice,
        } as any;
        await fn(tx);
      }),
    };
    bus = { emit: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoiceCancellationService,
        { provide: PrismaService, useValue: prisma },
        { provide: DomainEventBus, useValue: bus },
      ],
    }).compile();

    service = module.get(InvoiceCancellationService);
  });

  it('reverses consumption and emits events', async () => {
    prisma.invoice.findUnique.mockResolvedValue({ id: 1 });
    const res = await service.cancelInvoice(1);
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(bus.emit).toHaveBeenNthCalledWith(1, 'invoiceDenied', { invoiceId: 1 });
    expect(bus.emit).toHaveBeenNthCalledWith(2, 'cancelInvoice', { invoiceId: 1 });
    expect(res).toEqual({ success: true });
  });
});
