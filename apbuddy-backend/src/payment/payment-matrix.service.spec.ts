import { PaymentMatrixService } from './payment-matrix.service';
import { PrismaService } from '@/prisma/prisma.service';
import { PaymentMatrix } from '@/generated/prisma/client';

// Minimal mock of PrismaService
class MockPrismaService {
  paymentMatrix = {
    findMany: jest.fn(),
    create: jest.fn(),
  };
}

describe('PaymentMatrixService', () => {
  let service: PaymentMatrixService;
  let prisma: MockPrismaService;

  beforeEach(() => {
    prisma = new MockPrismaService();
    service = new PaymentMatrixService(prisma as unknown as PrismaService);
    jest.clearAllMocks();
  });

  it('findAll returns matrix list', async () => {
    const sample: PaymentMatrix[] = [
      { id: 1, companyId: 2, name: 'Default', isDefault: true } as PaymentMatrix,
    ];
    prisma.paymentMatrix.findMany.mockResolvedValue(sample);
    const res = await service.findAll(2);
    expect(prisma.paymentMatrix.findMany).toHaveBeenCalledWith({
      where: { companyId: 2 },
      include: { approvers: true },
    });
    expect(res).toBe(sample);
  });

  it('create returns new matrix', async () => {
    const dto = { name: 'Test', isDefault: false, approvers: [] };
    const created: PaymentMatrix = {
      id: 10,
      companyId: 3,
      name: 'Test',
      isDefault: false,
    } as PaymentMatrix;
    prisma.paymentMatrix.create.mockResolvedValue(created);
    const res = await service.create(3, dto);
    expect(prisma.paymentMatrix.create).toHaveBeenCalledWith({
      data: { companyId: 3, name: 'Test', isDefault: false },
    });
    expect(res).toBe(created);
  });
});
