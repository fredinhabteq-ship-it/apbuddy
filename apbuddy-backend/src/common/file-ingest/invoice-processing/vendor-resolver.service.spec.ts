import { VendorResolverService } from './vendor-resolver.service';

class MockPrisma {
  vendor = { findFirst: jest.fn() };
}

describe('VendorResolverService', () => {
  let service: VendorResolverService;
  let prisma: MockPrisma;
  const vendorsService = { create: jest.fn() } as any;
  const eventBus = { emit: jest.fn() } as any;

  beforeEach(() => {
    prisma = new MockPrisma();
    service = new VendorResolverService(
      prisma as any,
      vendorsService,
      eventBus as any,
    );
    jest.clearAllMocks();
  });

  it('emits vendorPending when creating new vendor', async () => {
    prisma.vendor.findFirst.mockResolvedValue(null);
    vendorsService.create.mockResolvedValue({ id: 42 });

    const id = await service.resolve(1, undefined, 'New Vendor');

    expect(vendorsService.create).toHaveBeenCalled();
    expect(eventBus.emit).toHaveBeenCalledWith('vendorPending', {
      companyId: 1,
      vendorId: 42,
    });
    expect(id).toBe(42);
  });

  it('resolves existing vendor by name case-insensitively or ERP ID', async () => {
    prisma.vendor.findFirst.mockResolvedValue({ id: 7 });

    const id = await service.resolve(2, undefined, 'ACME');

    expect(prisma.vendor.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          companyId: 2,
          OR: [
            { name: { equals: 'ACME', mode: 'insensitive' } },
            { erpId: 'ACME' },
          ],
        },
      }),
    );
    expect(id).toBe(7);
    expect(vendorsService.create).not.toHaveBeenCalled();
  });
});
