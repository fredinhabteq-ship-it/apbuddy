import { Test, TestingModule } from '@nestjs/testing';
import { VendorsController } from './vendors.controller';
import { VendorsService } from './vendors.service';
import { PrismaService } from '@/prisma/prisma.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { EmailsService } from '@/emails/emails.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { CompanyConfigService } from '@/company/company-config.service';
import { BaseFileIngestService } from '@/common/file-ingest/base-file-ingest.service';

describe('VendorsController', () => {
  let controller: VendorsController;
  let service: VendorsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VendorsController],
      providers: [
        VendorsService,
        { provide: BaseFileIngestService, useValue: { ingest: jest.fn() } },
        { provide: PrismaService, useValue: { vendor: { update: jest.fn() } } },
        {
          provide: DomainEventBus,
          useValue: { emit: jest.fn(), on: jest.fn() },
        },
        { provide: EmailsService, useValue: { sendMail: jest.fn() } },
        { provide: JwtService, useValue: new JwtService({ secret: 'test' }) },
        { provide: ConfigService, useValue: { get: jest.fn() } },
        {
          provide: CompanyConfigService,
          useValue: { getVendorDefaults: jest.fn() },
        },
      ],
    }).compile();

    controller = module.get<VendorsController>(VendorsController);
    service = module.get<VendorsService>(VendorsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('allows vendor onboarding without auth user', async () => {
    jest.spyOn(service, 'findOne').mockResolvedValue({ id: 1, companyId: 2 } as any);
    jest.spyOn(service, 'submitProfile').mockResolvedValue(undefined);
    await expect(
      controller.vendorOnboarding('1', { token: 't', name: 'V', paymentMethod: 'Check' } as any, {}),
    ).resolves.toEqual({ status: 'received' });
    expect(service.submitProfile).toHaveBeenCalledWith(1, {
      token: 't',
      name: 'V',
      paymentMethod: 'Check',
    });
  });

  it('lists pending approvals for user', async () => {
    const rows = [{ id: 1 }];
    jest.spyOn(service, 'listPendingApprovals').mockResolvedValue(rows as any);
    const res = await controller.listPendingApprovals({ user: { userId: 5 } });
    expect(service.listPendingApprovals).toHaveBeenCalledWith(5);
    expect(res).toBe(rows);
  });
});
