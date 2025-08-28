import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Storage } from '@google-cloud/storage';
import { PrismaService } from '@/prisma/prisma.service';

@Injectable()
export class PurchaseOrdersService {
  private readonly logger = new Logger(PurchaseOrdersService.name);
  private readonly storage = new Storage();
  constructor(private readonly prisma: PrismaService) {}

  /** List purchase orders optionally scoped to a company */
  async list(companyId?: number) {
    const where: any = {};
    if (companyId) where.companyId = companyId;
    return this.prisma.purchaseOrder.findMany({
      where,
      select: {
        id: true,
        purchaseOrderNumber: true,
        purchaseOrderDate: true,
        vendorId: true,
        status: true,
        totalAmount: true,
      },
      orderBy: { purchaseOrderDate: 'desc' },
    });
  }

  /** Fetch single purchase order with items */
  async get(id: number) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        items: true,
        vendor: { select: { name: true } },
        receivingFiles: { select: { id: true, receiptNumber: true } },
      },
    });
    if (!po) throw new NotFoundException(`Purchase order ${id} not found`);
    return po;
  }
}
