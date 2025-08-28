import { VendorsService } from '@/vendors/vendors.service';
import { VendorsController } from '@/vendors/vendors.controller';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { PrismaService } from '@/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { CompanyConfigService } from '@/company/company-config.service';
import { EmailsService } from '@/emails/emails.service';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import * as companyAccess from '@/common/utils/company-access.util';
import * as bcrypt from 'bcrypt';

describe('Vendor invite flow', () => {
  let service: VendorsService;
  let prisma: any;
  let eventBus: any;
  let jwt: JwtService;
  let cfg: CompanyConfigService;

  beforeEach(() => {
    prisma = {
      vendorInviteToken: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      vendor: { update: jest.fn() },
      user: { findUnique: jest.fn(), create: jest.fn() },
      companyUser: { findUnique: jest.fn(), create: jest.fn() },
    } as any;
    eventBus = { emit: jest.fn() } as any;
    jwt = new JwtService({ secret: 'test' });
    cfg = {
      getVendorDefaults: jest.fn(),
      get: jest.fn().mockResolvedValue(undefined),
    } as unknown as CompanyConfigService;
    service = new VendorsService(
      prisma as unknown as PrismaService,
      eventBus as unknown as DomainEventBus,
      jwt,
      cfg,
    );
  });

  it('creates signed invite token and stores hash', async () => {
    const token = await service.createInviteToken(1, 1);
    expect(typeof token).toBe('string');
    expect(prisma.vendorInviteToken.create).toHaveBeenCalled();
  });

  it('submits profile and creates vendor user', async () => {
    const token = jwt.sign({ vid: 1, jti: 'abc' });
    const hash = await bcrypt.hash(token, 10);
    prisma.vendorInviteToken.findFirst.mockResolvedValue({
      id: 5,
      tokenHash: hash,
      expiresAt: new Date(Date.now() + 1000),
    });
    prisma.vendor.update.mockResolvedValue({ id: 1, companyId: 2 });
    prisma.companyUser.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: 10 });
    await service.submitProfile(1, {
      token,
      name: 'V',
      email: 'v@example.com',
      paymentMethod: 'Check',
    });
    expect(prisma.vendor.update).toHaveBeenCalled();
    expect(prisma.user.create).toHaveBeenCalled();
    expect(prisma.companyUser.create).toHaveBeenCalledWith({
      data: { userId: expect.any(Number), companyId: 2, role: 'Vendor' },
    });
  });

  it('throws BadRequest when vendor email missing', async () => {
    const vendors = {
      findOne: jest.fn().mockResolvedValue({ id: 1, companyId: 2, email: null }),
      createInviteToken: jest.fn(),
    } as any;
    const emails = { sendMail: jest.fn() } as any;
    const controller = new VendorsController(
      vendors,
      emails as EmailsService,
      { get: jest.fn() } as unknown as ConfigService,
      {} as any,
    );
    jest
      .spyOn(companyAccess, 'checkCompanyAccess')
      .mockResolvedValue(undefined);
    await expect(controller.inviteVendor('1', { user: {} })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(vendors.createInviteToken).not.toHaveBeenCalled();
  });
});
