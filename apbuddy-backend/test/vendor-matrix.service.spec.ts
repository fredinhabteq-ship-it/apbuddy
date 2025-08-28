import { VendorMatrixService } from '@/vendors/vendor-matrix.service';
import { PrismaService } from '@/prisma/prisma.service';
import { BadRequestException } from '@nestjs/common';

describe('VendorMatrixService company scoping', () => {
  let service: VendorMatrixService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      vendorMatrix: {
        update: jest.fn(),
        delete: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      vendorMatrixEntry: { deleteMany: jest.fn(), createMany: jest.fn() },
      $transaction: (fn: any) => fn(prisma),
    } as any;
    service = new VendorMatrixService(prisma as unknown as PrismaService);
  });

  it('includes companyId when updating matrix', async () => {
    await service.update(1, 2, { approvers: [] } as any);
    expect(prisma.vendorMatrix.update).toHaveBeenCalledWith({
      where: { id: 1, companyId: 2 },
      data: { name: undefined, isDefault: undefined },
    });
  });

  it('includes companyId when deleting matrix', async () => {
    await service.remove(3, 4);
    expect(prisma.vendorMatrix.delete).toHaveBeenCalledWith({
      where: { id: 3, companyId: 4 },
    });
  });

  it('rejects approvers from another company on create', async () => {
    await expect(
      service.create(1, {
        approvers: [{ companyId: 2, userId: 5 }],
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects approvers from another company on update', async () => {
    await expect(
      service.update(1, 1, {
        approvers: [
          { companyId: 1, userId: 3 },
          { companyId: 2, userId: 4 },
        ],
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('clears other defaults on create', async () => {
    await service.create(1, { isDefault: true, approvers: [] } as any);
    expect(prisma.vendorMatrix.updateMany).toHaveBeenCalledWith({
      where: { companyId: 1 },
      data: { isDefault: false },
    });
    expect(prisma.vendorMatrix.create).toHaveBeenCalled();
  });

  it('clears other defaults on update', async () => {
    await service.update(2, 1, { isDefault: true, approvers: [] } as any);
    expect(prisma.vendorMatrix.updateMany).toHaveBeenCalledWith({
      where: { companyId: 1, NOT: { id: 2 } },
      data: { isDefault: false },
    });
    expect(prisma.vendorMatrix.update).toHaveBeenCalled();
  });
});
