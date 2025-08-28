import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { VendorsService } from '@/vendors/vendors.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';

@Injectable()
export class VendorResolverService {
  private readonly logger = new Logger(VendorResolverService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly vendorsService: VendorsService,
    private readonly eventBus: DomainEventBus,
  ) {}

  /**
   * Resolves vendor ID using explicit ID, name, ERP/vendor code, or tax ID as future enhancements.
   */
  async resolve(
    companyId: number,
    explicitVendorId?: number,
    vendorName?: string,
  ): Promise<number> {
    if (explicitVendorId) return explicitVendorId;

    if (vendorName) {
      const ident = vendorName.trim();
      const existing = await this.prisma.vendor.findFirst({
        where: {
          companyId,
          OR: [
            { name: { equals: ident, mode: 'insensitive' } as any },
            { erpId: ident },
          ],
        },
      });
      if (existing) return existing.id;
    }

    // fallback create
    const created = await this.vendorsService.create({
      companyId,
      name: vendorName ?? `Unnamed ${Date.now()}`,
      status: 'Pending',
    } as any);
    this.eventBus.emit('vendorPending', { companyId, vendorId: created.id });
    this.logger.log(`Created vendor id=${created.id} for company=${companyId}`);
    return created.id;
  }
}
