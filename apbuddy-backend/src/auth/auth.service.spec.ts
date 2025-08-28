import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { EmailsService } from '@/emails/emails.service';
import { AbilityFactory } from '@/casl/ability.factory';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { TwoFactorService } from './two-factor.service';

describe('AuthService', () => {
  let service: AuthService;

  let prisma: any;
  let emails: any;
  let config: any;

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
    };
    emails = { sendMail: jest.fn() };
    config = { get: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: DomainEventBus,
          useValue: { emit: jest.fn() },
        },
        { provide: TwoFactorService, useValue: { verify: jest.fn(), generateSecret: jest.fn(), enable: jest.fn() } },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn().mockReturnValue('test-token'),
          },
        },
        {
          provide: AbilityFactory,
          useValue: { createForUser: jest.fn().mockReturnValue({ rules: [] }) },
        },
        { provide: EmailsService, useValue: emails },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('requestPasswordReset', () => {
    it('creates token and emails user', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1, email: 'u@example.com' });
      const result = await service.requestPasswordReset('u@example.com');
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'u@example.com' } });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          passwordResetToken: expect.any(String),
          passwordResetTokenExpiry: expect.any(Date),
        },
      });
      expect(emails.sendMail).toHaveBeenCalledWith(
        'u@example.com',
        'Password reset',
        expect.stringContaining('/reset-password?code=')
      );
      expect(result).toEqual({ message: 'Password reset email sent' });
    });

    it('throws NotFoundException when user missing', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.requestPasswordReset('none@example.com')).rejects.toThrow('User not found');
    });
  });
});
