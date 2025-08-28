import { InvoiceDocumentAiService } from './invoice-document-ai.service';

class MockPrisma {
  company = { findUnique: jest.fn() };
}

describe('InvoiceDocumentAiService matching level', () => {
  let svc: InvoiceDocumentAiService;
  let prisma: MockPrisma;

  beforeEach(() => {
    prisma = new MockPrisma();
    svc = new InvoiceDocumentAiService(
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      prisma as any, // PrismaService is the 7th argument
      {} as any, // CompanyConfigService is the 8th argument
    );
  });

  it('maps ONE_WAY to level 1', async () => {
    prisma.company.findUnique.mockResolvedValue({ matchingType: 'ONE_WAY' });
    const level = await (svc as any).fetchCompanyMatchingLevel(1);
    expect(level).toBe(1);
  });

  it('maps TWO_WAY to level 2', async () => {
    prisma.company.findUnique.mockResolvedValue({ matchingType: 'TWO_WAY' });
    const level = await (svc as any).fetchCompanyMatchingLevel(2);
    expect(level).toBe(2);
  });

  it('defaults to level 3', async () => {
    prisma.company.findUnique.mockResolvedValue({ matchingType: 'THREE_WAY' });
    const level1 = await (svc as any).fetchCompanyMatchingLevel(3);
    expect(level1).toBe(3);

    prisma.company.findUnique.mockResolvedValue(null);
    const level2 = await (svc as any).fetchCompanyMatchingLevel(4);
    expect(level2).toBe(3);
  });
});

/* eslint-disable @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access,@typescript-eslint/no-unsafe-argument */

describe('InvoiceDocumentAiService', () => {
  const extractor = { extract: jest.fn() } as any;
  const vendorResolver = { resolve: jest.fn().mockResolvedValue(1) } as any;
  const repository = { save: jest.fn().mockResolvedValue(10) } as any;
  const tolerance = { apply: jest.fn() } as any;
  const eventBus = { emit: jest.fn() } as any;
  const invoicesSvc = { assertNotDuplicate: jest.fn() } as any;
  const companyConfigMock = { get: jest.fn() } as any; // Renamed for clarity
  const prismaMock = { company: { findUnique: jest.fn() } } as any; // Mock for PrismaService

  const service = new InvoiceDocumentAiService(
    extractor,
    vendorResolver,
    repository,
    tolerance,
    eventBus,
    invoicesSvc,
    prismaMock, // Corrected: 7th argument is PrismaService
    companyConfigMock, // Corrected: 8th argument is CompanyConfigService
  );

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2023-01-02T00:00:00Z'));
    jest.clearAllMocks();
    companyConfigMock.get.mockResolvedValue('RECV,CR MEMO');
    // Mock prisma call for fetchCompanyMatchingLevel used within processDocument
    // Default to THREE_WAY for this test suite, adjust if specific tests need other levels
    prismaMock.company.findUnique.mockResolvedValue({
      matchingType: 'THREE_WAY',
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('generates unique invoice number for alphabetic values', async () => {
    extractor.extract.mockResolvedValue({
      invoiceNumber: 'RECV',
      items: [],
      totalAmount: 0,
    });
    await service.processDocument({
      companyId: 1,
      vendorId: 1,
      gcsUri: 'gs://test.pdf',
    });

    expect(invoicesSvc.assertNotDuplicate).toHaveBeenCalledWith(
      1,
      1,
      'RECV-20230102',
    );
    expect(repository.save).toHaveBeenCalledWith(
      1,
      1,
      'gs://test.pdf',
      expect.objectContaining({
        invoiceNumber: 'RECV-20230102',
        rawInvoiceNumber: 'RECV',
      }),
    );
  });
});
