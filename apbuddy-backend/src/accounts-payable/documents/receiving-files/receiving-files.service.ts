import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';

@Injectable()
export class ReceivingFilesService {

  constructor(private readonly prisma: PrismaService) {}



  /** List receiving files optionally filtered by company */
  async list(companyId?: number) {
    const where: any = {};
    if (companyId) where.companyId = companyId;
    return this.prisma.receivingFile.findMany({
      where,
      select: {
        id: true,
        purchaseOrderNumber: true,
        receiptDate: true,
        status: true,
      },
      orderBy: { receiptDate: 'desc' },
    });
  }

  /** Fetch receiving file with items */
  async get(id: number) {
    const rf = await this.prisma.receivingFile.findUnique({
      where: { id },
      include: { items: true, vendor: { select: { name: true } } },
    });
    if (!rf) throw new NotFoundException(`Receiving file ${id} not found`);
    return rf;
  }
}
