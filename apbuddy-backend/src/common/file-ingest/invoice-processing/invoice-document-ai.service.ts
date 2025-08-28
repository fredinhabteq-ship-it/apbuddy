import { Injectable, Logger, Inject } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { InvoiceExtractor } from './invoice-extractor.interface';
import { VendorResolverService } from './vendor-resolver.service';
import { InvoiceRepository } from './invoice-repository.interface';
import { InvoiceToleranceService } from './invoice-tolerance.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { InvoicesService } from '@/accounts-payable/documents/invoices/invoices.service';
import { CompanyConfigService } from '@/company/company-config.service';

/**
 * Orchestrates PDF invoice ingestion: extraction → vendor resolution → persistence
 * → tolerance validation → domain event.
 *
 * Keeps legacy class name for compatibility with existing callers.
 */
@Injectable()
export class InvoiceDocumentAiService {
  private readonly logger = new Logger(InvoiceDocumentAiService.name);

  constructor(
    @Inject('INVOICE_EXTRACTOR') private readonly extractor: InvoiceExtractor,
    private readonly vendorResolver: VendorResolverService,
    @Inject('INVOICE_REPOSITORY')
    private readonly repository: InvoiceRepository,
    private readonly toleranceService: InvoiceToleranceService,
    private readonly eventBus: DomainEventBus,
    private readonly invoicesService: InvoicesService,
    private readonly prisma: PrismaService,
    private readonly config: CompanyConfigService,
  ) {}

  async processDocument({
    companyId,
    vendorId,
    gcsUri,
  }: {
    companyId: number;
    vendorId?: number;
    gcsUri: string;
  }): Promise<{ recordId: number }> {
    // 1. Extract
    const dto = await this.extractor.extract(gcsUri);

    // Normalize invoice number if non-unique
    const origNumber = dto.invoiceNumber;
    let nonUnique: string[] = [];
    const cfg = await this.config.get(companyId, 'NON_UNIQUE_INVOICE_CODES');
    if (cfg) {
      nonUnique = cfg
        .split(',')
        .map((v) => v.trim().toUpperCase())
        .filter((v) => v);
    }
    if (
      origNumber &&
      (/^[A-Za-z]+$/.test(origNumber) ||
        nonUnique.includes(origNumber.toUpperCase()))
    ) {
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      dto.rawInvoiceNumber = origNumber;
      dto.invoiceNumber = `${origNumber}-${stamp}`;
    }

    // 2. Vendor resolution (consider tax id)
    const resolvedVendorId = await this.vendorResolver.resolve(
      companyId,
      vendorId,
      dto.vendorName,
    );

    // 3. Duplicate check
    await this.invoicesService.assertNotDuplicate(
      companyId,
      resolvedVendorId,
      dto.invoiceNumber,
    );

    // 4. Persistence
    const invoiceId = await this.repository.save(
      companyId,
      resolvedVendorId,
      gcsUri,
      dto,
    );

    // Emit durable InvoiceCreated event (payload includes matchingLevel for workflow)
    this.eventBus.emit('invoiceCreated', {
      invoiceId,
      companyId,
      matchingLevel: await this.fetchCompanyMatchingLevel(companyId),
    });

    // 5. Tolerance validation
    await this.toleranceService.apply(companyId, resolvedVendorId, invoiceId);

    // 6. Domain event
    this.eventBus.emit('invoiceProcessed', { companyId, invoiceId });

    this.logger.log(`Invoice processed id=${invoiceId}`);
    return { recordId: invoiceId };
  }

  private async fetchCompanyMatchingLevel(
    companyId: number,
  ): Promise<1 | 2 | 3> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { matchingType: true },
    });

    if (company) {
      switch (company.matchingType) {
        case 'ONE_WAY':
          return 1;
        case 'TWO_WAY':
          return 2;
        case 'THREE_WAY':
        default:
          return 3;
      }
    }
    // Default to 3-way if company or matchingType is not found
    return 3;
  }
}
