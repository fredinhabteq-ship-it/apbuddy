import { repl } from '@nestjs/core';
import { AppModule } from './app.module';
import { Storage } from '@google-cloud/storage';
import { randomUUID } from 'crypto';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { FileType } from '@/core/file-type';
import { BaseFileIngestService } from '@/common/file-ingest/base-file-ingest.service';

async function bootstrap() {
  /**
   * NestJS built-in REPL starter. Returns the underlying Node.js ReplServer.
   * We then enrich its context with operator helpers.
   */
  // Create standalone application context so we can grab providers early.
  const appCtx = await NestFactory.createApplicationContext(AppModule);
  const logger = new Logger('REPL');
  const prisma = appCtx.get(PrismaService);
  const ingest = appCtx.get(BaseFileIngestService);

  // Start Nest REPL (separate instance) and inject helpers/providers.
  const replServer = await repl(AppModule);
  const storage = new Storage();

  /**
   * Generate a CSV string with the provided headers and N dummy rows.
   * Example: generateCsv(['COL_A','COL_B'], 3)
   */
  function generateCsv(headers: string[], rows = 5): string {
    const lines: string[] = [];
    lines.push(headers.join(','));
    for (let i = 0; i < rows; i++) {
      const row = headers.map((h) => `${h}_${i + 1}`);
      lines.push(row.join(','));
    }
    return lines.join('\n');
  }

  /**
   * Upload a CSV string (or Buffer) to the standard GCS layout and return the gs:// URI.
   * bucket: from FILE_INGEST_BUCKET env (required)
   * category: FileType value (e.g., 'purchase_order')
   */
  async function uploadCsv(
    companyId: number,
    category: FileType | string,
    csv: string | Buffer,
    filename?: string,
  ): Promise<string> {
    const bucketName = process.env.FILE_INGEST_BUCKET;
    if (!bucketName) {
      throw new Error('Set FILE_INGEST_BUCKET env var first');
    }
    const name = filename || `repl-${Date.now()}-${randomUUID()}.csv`;
    const objectPath = `${companyId}/${category}/${name}`;
    await storage.bucket(bucketName).file(objectPath).save(csv);
    const uri = `gs://${bucketName}/${objectPath}`;
    logger.log(`Uploaded to ${uri}`);
    return uri;
  }

  /**
   * Upsert a column mapping document for a company & file category.
   * mapping is an object { originalHeader: canonicalField }
   */
  async function setFileMapping(
    companyId: number,
    category: FileType | string,
    mapping: Record<string, string>,
  ) {
    await prisma.fileMapping.upsert({
      where: { companyId_fileType: { companyId, fileType: category as FileType } },
      create: { companyId, fileType: category as FileType, mapping },
      update: { mapping },
    });
    logger.log('Mapping saved (file_mapping table)');
  }

  async function getFileMapping(companyId: number, category: FileType | string) {
    const rec = await prisma.fileMapping.findUnique({
      where: { companyId_fileType: { companyId, fileType: category as FileType } },
    });
    return (rec?.mapping as any) ?? {};
  }

  /**
   * Trigger an ingest run for a given gs:// URI (bypasses Pub/Sub for quick tests).
   */
  async function ingestUri(companyId: number, category: string, gcsUri: string) {
    await ingest.ingest(companyId, category, gcsUri);
    logger.log('Ingest complete');
  }

  // Expose helpers to the REPL context
  Object.assign(replServer.context, {
    generateCsv,
    uploadCsv,
    uploadFile: uploadCsv,
    setFileMapping,
    getFileMapping,
    ingestUri,
    prisma,
    app: appCtx,
  });

  logger.log('\nOperator helpers loaded: generateCsv, uploadCsv, setFileMapping, getFileMapping, ingestUri');
}

bootstrap();