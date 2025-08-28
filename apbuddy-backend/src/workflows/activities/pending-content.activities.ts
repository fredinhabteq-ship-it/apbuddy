import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { BaseFileIngestService } from '@/common/file-ingest/base-file-ingest.service';

/**
 * Activities for processing documents that were held pending vendor approval.
 */
@Injectable()
export class PendingContentActivities {
  private readonly logger = new Logger(PendingContentActivities.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly baseIngest: BaseFileIngestService,
  ) {}

  /** Fetch pending documents for a vendor and return basic info for re-ingest. */
  async fetchPendingDocs(
    companyId: number,
    vendorId: number,
  ): Promise<PendingDocumentInfo[]> {
    this.logger.log(`Fetching pending documents for vendor ${vendorId}`);
    const docs = await this.prisma.document.findMany({
      where: { companyId, vendorId, status: 'Pending' },
    });
    return docs.map((doc) => ({
      fileType: doc.fileType,
      filePath: doc.filePath,
    }));
  }

  /** Ingest a single document file. */
  async ingestFile(
    companyId: number,
    fileType: string,
    filePath: string,
  ): Promise<void> {
    await this.baseIngest.ingest(companyId, fileType as any, filePath);
  }

  /** Archive documents when a vendor is denied. */
  async archiveVendorDocs(companyId: number, vendorId: number): Promise<void> {
    this.logger.log(`Archiving documents for denied vendor ${vendorId}`);
    await this.prisma.document.updateMany({
      where: { companyId, vendorId },
      data: { status: 'Archived' },
    });
  }
}

export type PendingDocumentInfo = { fileType: string; filePath: string };
