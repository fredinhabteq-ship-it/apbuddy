import { TwoFactorService } from '@/auth/two-factor.service';
import { PrismaService } from '@/prisma/prisma.service';

describe('TwoFactorService', () => {
  let service: TwoFactorService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      user: {
        update: jest.fn(),
        findUnique: jest.fn(),
      },
    } as any;
    service = new TwoFactorService(prisma as unknown as PrismaService);
  });

  it('generates secret and otpauth', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, email: 'u@example.com' });
    const result = await service.generateSecret(1);
    expect(prisma.user.update).toHaveBeenCalled();
    expect(result.secret).toBeDefined();
    expect(result.otpauth).toContain('otpauth://');
  });

  it('verifies token', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 2, totpSecret: 'ABC' });
    jest.spyOn(require('otplib').authenticator, 'verify').mockReturnValue(true);
    const ok = await service.verify(2, '123');
    expect(ok).toBe(true);
  });
});
