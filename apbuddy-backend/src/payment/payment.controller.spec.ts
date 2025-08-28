import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';

describe('PaymentController', () => {
  let controller: PaymentController;
  let service: PaymentService;

  beforeEach(() => {
    service = { initiatePayments: jest.fn() } as any;
    controller = new PaymentController(service);
    jest.clearAllMocks();
  });

  it('should call initiatePayments on service', async () => {
    const companyId = 2;
    const invoiceIds = [10, 11];
    (service.initiatePayments as jest.Mock).mockResolvedValue(undefined);
    await controller.initiate(companyId, { invoiceIds });
    expect(service.initiatePayments).toHaveBeenCalledWith(
      companyId,
      invoiceIds,
    );
  });
});
