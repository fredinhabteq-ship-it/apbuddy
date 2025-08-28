import { CompanyConfigService } from '@/company/company-config.service';
import { ConfigService } from '@nestjs/config';

class MockPrisma {
  companyConfig = { findMany: jest.fn(), findUnique: jest.fn() };
  vendor = { findUnique: jest.fn() };
}

describe('CompanyConfigService matching thresholds', () => {
  let svc: CompanyConfigService;
  let prisma: MockPrisma;

  beforeEach(() => {
    prisma = new MockPrisma();
    svc = new CompanyConfigService(prisma as any, new ConfigService());
  });

  it('applies company overrides and caches', async () => {
    prisma.companyConfig.findMany.mockResolvedValue([
      { key: 'PRICE_TOLERANCE_PCT', value: '10' },
      { key: 'QTY_TOLERANCE_PCT', value: '1' },
      { key: 'LINE_TOTAL_TOLERANCE', value: '3' },
    ]);

    const t1 = await svc.getThresholds(7);
    expect(t1.priceTolerancePct).toBe(10);
    expect(t1.qtyTolerancePct).toBe(1);
    expect(t1.lineTotalTolerancePct).toBe(3);
    expect(prisma.companyConfig.findMany).toHaveBeenCalledTimes(1);

    const t2 = await svc.getThresholds(7);
    expect(prisma.companyConfig.findMany).toHaveBeenCalledTimes(1);
    expect(t2).toEqual(t1);

    prisma.companyConfig.findMany.mockResolvedValue([]);
    await svc.refreshMatchingThresholds(7);
    await svc.getThresholds(7);
    expect(prisma.companyConfig.findMany).toHaveBeenCalledTimes(2);
  });

  it('returns wait timeout overrides', async () => {
    prisma.companyConfig.findUnique.mockImplementation(({ where }) => {
      const key = where.companyId_key.key;
      if (key === 'PO_WAIT_TIMEOUT_MS') return { value: '1000' } as any;
      if (key === 'RF_WAIT_TIMEOUT_MS') return { value: '2000' } as any;
      return null;
    });
    const res = await svc.getWaitTimeouts(5);
    expect(res.poTimeoutMs).toBe(1000);
    expect(res.rfTimeoutMs).toBe(2000);
  });

  it('parses tiered price tolerances', async () => {
    prisma.companyConfig.findMany.mockResolvedValue([
      { key: 'PRICE_TOLERANCE_TIERS', value: '0-1000:5,1000-:2' },
    ]);
    const t = await svc.getThresholds(9);
    expect(t.priceToleranceTiers).toEqual([
      { min: 0, max: 1000, pct: 5 },
      { min: 1000, pct: 2 },
    ]);
  });
});
