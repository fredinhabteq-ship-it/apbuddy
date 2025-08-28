import { VendorMatrixController } from './vendor-matrix.controller';
import { VendorMatrixService } from './vendor-matrix.service';
import { PrismaService } from '@/prisma/prisma.service';
import * as companyAccess from '@/common/utils/company-access.util';
import { UnauthorizedException } from '@nestjs/common';

describe('VendorMatrixController', () => {
  let controller: VendorMatrixController;
  let service: VendorMatrixService;
  const prisma = {} as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = { findAll: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() } as any;
    jest.spyOn(companyAccess, 'checkCompanyAccess').mockResolvedValue(undefined);
    controller = new VendorMatrixController(service, prisma);
  });

  it('findAll returns list', async () => {
    const output = [{ id: 1 }];
    (service.findAll as jest.Mock).mockResolvedValue(output);
    expect(await controller.findAll(5, { user: {} })).toBe(output);
    expect(service.findAll).toHaveBeenCalledWith(5);
  });

  it('create calls service.create', async () => {
    const dto = { name: 'M1', isDefault: true, approvers: [] };
    const created = { id: 2 };
    (service.create as jest.Mock).mockResolvedValue(created);
    expect(await controller.create(6, dto as any, { user: {} })).toBe(created);
    expect(service.create).toHaveBeenCalledWith(6, dto);
  });

  it('update calls service.update', async () => {
    const dto = { name: 'X', isDefault: false, approvers: [] };
    const updated = { id: 3 };
    (service.update as jest.Mock).mockResolvedValue(updated);
    expect(
      await controller.update(7, 8, dto as any, { user: {} }),
    ).toBe(updated);
    expect(service.update).toHaveBeenCalledWith(8, 7, dto);
  });

  it('remove calls service.remove', async () => {
    (service.remove as jest.Mock).mockResolvedValue({});
    expect(await controller.remove(9, 10, { user: {} })).toEqual({});
    expect(service.remove).toHaveBeenCalledWith(10, 9);
  });

  it('throws Unauthorized when access denied', async () => {
    (companyAccess.checkCompanyAccess as jest.Mock).mockRejectedValue(
      new UnauthorizedException(),
    );
    await expect(
      controller.findAll(5, { user: {} }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
