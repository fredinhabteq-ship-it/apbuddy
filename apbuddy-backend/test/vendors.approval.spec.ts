import { VendorsService } from '@/vendors/vendors.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { PrismaService } from '@/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { CompanyConfigService } from '@/company/company-config.service';

describe('VendorsService approval methods', () => {
  let service: VendorsService;
  let prisma: { vendor: { update: jest.Mock; findUnique: jest.Mock } };
  let eventBus: { emit: jest.Mock };
  let jwt: JwtService;
  let cfg: CompanyConfigService;

  beforeEach(() => {
    prisma = { vendor: { update: jest.fn(), findUnique: jest.fn() } } as any;
    eventBus = { emit: jest.fn() } as any;
    jwt = new JwtService({ secret: 'test' });
    cfg = { getVendorDefaults: jest.fn() } as unknown as CompanyConfigService;
    service = new VendorsService(
      prisma as unknown as PrismaService,
      eventBus as unknown as DomainEventBus,
      jwt,
      cfg,
    );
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
    await service.denyVendor(5, 6, 7);
    expect(prisma.vendor.update).not.toHaveBeenCalled();
    expect(eventBus.emit).toHaveBeenCalledWith('vendorApprovalSubmitted', {
      vendorId: 6,
      approverId: 7,
      approved: false,
    });
  });

  it('emits vendorApproved when status changes to Approved', async () => {
    prisma.vendor.findUnique.mockResolvedValue({ status: 'Pending' });
    prisma.vendor.update.mockResolvedValue({ id: 1 });
    await service.update(1, 2, { status: 'Approved' } as any);
    expect(eventBus.emit).toHaveBeenCalledWith('vendorApproved', {
      companyId: 2,
      vendorId: 1,
    });
  });

  it('emits vendorDenied when status changes to Disabled', async () => {
    prisma.vendor.findUnique.mockResolvedValue({ status: 'Pending' });
    prisma.vendor.update.mockResolvedValue({ id: 1 });
    await service.update(1, 2, { status: 'Disabled' } as any);
    expect(eventBus.emit).toHaveBeenCalledWith('vendorDenied', {
      companyId: 2,
      vendorId: 1,
    });
  });
});
