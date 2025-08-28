import { PaymentMatrixController } from './payment-matrix.controller';
import { PaymentMatrixService } from './payment-matrix.service';
import { PaymentMatrix } from '@/generated/prisma/client';

describe('PaymentMatrixController', () => {
  let controller: PaymentMatrixController;
  let service: PaymentMatrixService;

  beforeEach(() => {
    service = { findAll: jest.fn(), create: jest.fn() } as unknown as PaymentMatrixService;
    controller = new PaymentMatrixController(service);
    jest.clearAllMocks();
  });

  it('findAll returns list', async () => {
    const output: PaymentMatrix[] = [{ id: 1 } as PaymentMatrix];
    (service.findAll as jest.Mock).mockResolvedValue(output);
    expect(await controller.findAll(5)).toBe(output);
    expect(service.findAll).toHaveBeenCalledWith(5);
  });

  it('create calls service.create', async () => {
    const dto = { name: 'M1', isDefault: true, approvers: [] };
    const created = { id: 2 };
    (service.create as jest.Mock).mockResolvedValue(created);
    expect(await controller.create(6, dto)).toBe(created);
    expect(service.create).toHaveBeenCalledWith(6, dto);
  });
});
