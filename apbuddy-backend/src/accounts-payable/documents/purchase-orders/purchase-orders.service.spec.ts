import { PurchaseOrdersService } from './purchase-orders.service';
import { PrismaService } from '@/prisma/prisma.service';

class MockPrismaService {
  purchaseOrder = {
    findMany: jest.fn(),
    findUnique: jest.fn(),
  };
}

describe('PurchaseOrdersService', () => {
  let svc: PurchaseOrdersService;
  let prisma: MockPrismaService;

  beforeEach(() => {
    prisma = new MockPrismaService();
    svc = new PurchaseOrdersService(prisma as unknown as PrismaService);
  });

  it('list forwards company filter', async () => {
    prisma.purchaseOrder.findMany.mockResolvedValue([]);
    await svc.list(5);
    expect(prisma.purchaseOrder.findMany).toHaveBeenCalled();
    expect(prisma.purchaseOrder.findMany.mock.calls[0][0].where).toEqual({
      companyId: 5,
    });
  });

  it('get throws when missing', async () => {
    prisma.purchaseOrder.findUnique.mockResolvedValue(null);
    await expect(svc.get(1)).rejects.toThrow('Purchase order 1 not found');
  });
});
