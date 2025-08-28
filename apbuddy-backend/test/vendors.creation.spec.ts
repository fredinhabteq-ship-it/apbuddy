import { VendorsService } from '@/vendors/vendors.service';
import { PrismaService } from '@/prisma/prisma.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { JwtService } from '@nestjs/jwt';
import { CompanyConfigService } from '@/company/company-config.service';

describe('VendorsService create defaults', () => {
  let service: VendorsService;
  let prisma: any;
  let bus: any;
  let jwt: JwtService;
  let cfg: CompanyConfigService;

  beforeEach(() => {
    prisma = { vendor: { create: jest.fn() } } as any;
    bus = { emit: jest.fn() } as any;
    jwt = new JwtService({ secret: 'test' });
    cfg = {
      getVendorDefaults: jest.fn().mockResolvedValue({
        toleranceType: 'ABSOLUTE',
        toleranceValue: 5,
        priceToleranceTiers: '0-:3',
        paymentTerms: 'Net30',
      }),
    } as unknown as CompanyConfigService;
    service = new VendorsService(
      prisma as unknown as PrismaService,
      bus as unknown as DomainEventBus,
      jwt,
      cfg,
    );
  });

  it('applies defaults when creating vendor', async () => {
    await service.create({ companyId: 1, name: 'V', status: 'Pending' } as any);
    expect(prisma.vendor.create).toHaveBeenCalledWith({
      data: {
        toleranceType: 'ABSOLUTE',
        toleranceValue: 5,
        priceToleranceTiers: '0-:3',
        paymentTerms: 'Net30',
        companyId: 1,
        name: 'V',
        status: 'Pending',
      },
    });
  });
});
