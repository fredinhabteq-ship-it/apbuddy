import { VendorMatrixService } from './vendor-matrix.service';
import { PrismaService } from '@/prisma/prisma.service';

class MockPrismaService {
  vendorMatrix = {
    findMany: jest.fn(),
    create: jest.fn(),
  };
  vendorMatrixEntry = {
    createMany: jest.fn(),
  };
  $transaction = jest.fn().mockImplementation(async (
    fn: (tx: Pick<PrismaService, 'vendorMatrix' | 'vendorMatrixEntry'>) => any,
  ) => {
    const tx = {
      vendorMatrix: this.vendorMatrix,
      vendorMatrixEntry: this.vendorMatrixEntry,
    } as unknown as Pick<PrismaService, 'vendorMatrix' | 'vendorMatrixEntry'>;
    return fn(tx);
  });
}

describe('VendorMatrixService', () => {
  let service: VendorMatrixService;
  let prisma: MockPrismaService;

  beforeEach(() => {
    prisma = new MockPrismaService();
    service = new VendorMatrixService(prisma as unknown as PrismaService);
    jest.clearAllMocks();
  });

  it('findAll returns matrix list', async () => {
    const sample = [{ id: 1, companyId: 2, name: 'Default', isDefault: true }];
    prisma.vendorMatrix.findMany.mockResolvedValue(sample);
    const res = await service.findAll(2);
    expect(prisma.vendorMatrix.findMany).toHaveBeenCalledWith({
      where: { companyId: 2 },
      include: { approvers: true },
    });
    expect(res).toBe(sample);
  });

  it('create returns new matrix with no approvers', async () => {
    const dto = { name: 'Test', isDefault: false, approvers: [] };
    const created = { id: 10, companyId: 3, name: 'Test', isDefault: false };
    prisma.vendorMatrix.create.mockResolvedValue(created);
    const res = await service.create(3, dto);

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(prisma.vendorMatrix.create).toHaveBeenCalledWith({
      data: { companyId: 3, name: 'Test', isDefault: false },
    });
    expect(prisma.vendorMatrixEntry.createMany).not.toHaveBeenCalled();
    expect(res).toBe(created);
  });

  it('create inserts matrix entries for approvers', async () => {
    const dto = {
      name: 'Matrix',
      isDefault: false,
      approvers: [
        { companyId: 7, userId: 1 },
        { companyId: 7, userId: 2 },
      ],
    };
    const created = { id: 20, companyId: 7, name: 'Matrix', isDefault: false };
    prisma.vendorMatrix.create.mockResolvedValue(created);

    const res = await service.create(7, dto);

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(prisma.vendorMatrix.create).toHaveBeenCalledWith({
      data: { companyId: 7, name: 'Matrix', isDefault: false },
    });
    expect(prisma.vendorMatrixEntry.createMany).toHaveBeenCalledWith({
      data: [
        { matrixId: 20, companyId: 7, userId: 1 },
        { matrixId: 20, companyId: 7, userId: 2 },
      ],
    });
    expect(res).toBe(created);
  });
});
