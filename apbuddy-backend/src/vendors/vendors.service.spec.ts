import { VendorsService } from './vendors.service';
import { PrismaService } from '@/prisma/prisma.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { JwtService } from '@nestjs/jwt';
import { CompanyConfigService } from '@/company/company-config.service';
import { UpdateVendorDto } from './dto/update-vendor.dto';

class MockPrisma {
  vendor = {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  vendorApproval = {
    findMany: jest.fn(),
  };
}

class MockEventBus {
  emit = jest.fn();
  on = jest.fn();
}

describe('VendorsService', () => {
  let service: VendorsService;
  let prisma: MockPrisma;
  let eventBus: MockEventBus;
  let jwt: JwtService;
  let cfg: CompanyConfigService;

  beforeEach(() => {
    prisma = new MockPrisma();
    eventBus = new MockEventBus();
    jwt = new JwtService({ secret: 'test' });
    cfg = { getVendorDefaults: jest.fn() } as unknown as CompanyConfigService;
    service = new VendorsService(
      prisma as unknown as PrismaService,
      eventBus as unknown as DomainEventBus,
      jwt,
      cfg,
    );
    jest.clearAllMocks();
  });

  it('findAll filters by companyId', async () => {
    const list = [{ id: 1 }];
    prisma.vendor.findMany.mockResolvedValue(list);
    const res = await service.findAll(7);
    expect(prisma.vendor.findMany).toHaveBeenCalledWith({ where: { companyId: 7 } });
    expect(res).toBe(list);
  });

  it('approveVendor updates status and emits event', async () => {
    await service.approveVendor(1, 2, 3);
    expect(prisma.vendor.update).not.toHaveBeenCalled();
    expect(eventBus.emit).toHaveBeenCalledWith('vendorApprovalSubmitted', {
      vendorId: 2,
      approverId: 3,
      approved: true,
    });
  });

  it('denyVendor updates status and emits event', async () => {
    await service.denyVendor(4, 5, 6);
    expect(prisma.vendor.update).not.toHaveBeenCalled();
    expect(eventBus.emit).toHaveBeenCalledWith('vendorApprovalSubmitted', {
      vendorId: 5,
      approverId: 6,
      approved: false,
    });
  });

  it('emits vendorApproved when status changes to Approved', async () => {
    prisma.vendor.findUnique.mockResolvedValue({ status: 'Pending' });
    prisma.vendor.update.mockResolvedValue({ id: 1 });
    await service.update(1, 2, { status: 'Approved' } as UpdateVendorDto);
    expect(eventBus.emit).toHaveBeenCalledWith('vendorApproved', {
      companyId: 2,
      vendorId: 1,
    });
  });

  it('emits vendorDenied when status changes to Disabled', async () => {
    prisma.vendor.findUnique.mockResolvedValue({ status: 'Pending' });
    prisma.vendor.update.mockResolvedValue({ id: 1 });
    await service.update(1, 2, { status: 'Disabled' } as UpdateVendorDto);
    expect(eventBus.emit).toHaveBeenCalledWith('vendorDenied', {
      companyId: 2,
      vendorId: 1,
    });
  });

  it('listPendingApprovals queries by approverId', async () => {
    const rows = [{ id: 1 }];
    prisma.vendorApproval.findMany.mockResolvedValue(rows);
    const res = await service.listPendingApprovals(9);
    expect(prisma.vendorApproval.findMany).toHaveBeenCalledWith({
      where: { approverId: 9, status: 'Pending' },
      include: { vendor: true },
    });
    expect(res).toBe(rows);
  });
});


