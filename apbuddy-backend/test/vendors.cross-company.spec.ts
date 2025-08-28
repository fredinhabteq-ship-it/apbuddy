import { VendorsService } from '@/vendors/vendors.service';
import { PrismaService } from '@/prisma/prisma.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { JwtService } from '@nestjs/jwt';
import { CompanyConfigService } from '@/company/company-config.service';

describe('VendorsService company scoping', () => {
  let service: VendorsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      vendor: {
        update: jest.fn(),
        delete: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({ status: 'Pending' }),
      },
    } as any;
    service = new VendorsService(
      prisma as unknown as PrismaService,
      { emit: jest.fn() } as unknown as DomainEventBus,
      new JwtService({ secret: 'test' }),
      { getVendorDefaults: jest.fn() } as unknown as CompanyConfigService,
    );
  });

  it('includes companyId in update queries', async () => {
    await service.update(1, 2, { name: 'x' } as any);
    expect(prisma.vendor.update).toHaveBeenCalledWith({
      where: { id: 1, companyId: 2 },
      data: { name: 'x' },
    });
  });

  it('includes companyId in delete queries', async () => {
    await service.remove(5, 6);
    expect(prisma.vendor.delete).toHaveBeenCalledWith({
      where: { id: 5, companyId: 6 },
    });
  });
});
