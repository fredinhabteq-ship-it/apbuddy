import { CompanyConfigService } from './company-config.service';
import { ConfigService } from '@nestjs/config';

class MockPrisma {
  companyConfig = { findUnique: jest.fn() };
  company = { findUnique: jest.fn() };
}

describe('CompanyConfigService.get with org fallback', () => {
  let prisma: MockPrisma;
  let svc: CompanyConfigService;

  beforeEach(() => {
    prisma = new MockPrisma();
    svc = new CompanyConfigService(prisma as any, new ConfigService());
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('returns organization value when company key missing', async () => {
    prisma.companyConfig.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ value: 'org-val' });
    prisma.company.findUnique.mockResolvedValue({ organizationId: 2 });

    const res = await svc.get(1, 'TEST');
    expect(res).toBe('org-val');
    expect(prisma.companyConfig.findUnique).toHaveBeenCalledTimes(2);
  });

  it('returns undefined when key absent in both places', async () => {
    prisma.companyConfig.findUnique.mockResolvedValue(null);
    prisma.company.findUnique.mockResolvedValue({ organizationId: 2 });

    const res = await svc.get(1, 'NOPE');
    expect(res).toBeUndefined();
    expect(prisma.companyConfig.findUnique).toHaveBeenCalledTimes(2);
  });
});
