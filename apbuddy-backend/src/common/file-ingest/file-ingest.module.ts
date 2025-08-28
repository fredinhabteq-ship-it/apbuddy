import { Module } from '@nestjs/common';
import { PrismaModule } from '@/prisma/prisma.module';
import { PurchaseOrdersModule } from '@/accounts-payable/documents/purchase-orders/purchase-orders.module';
import { VendorsModule } from '@/vendors/vendors.module';
import { BaseFileIngestService } from './base-file-ingest.service';
import { FileMappingService } from './file-mapping.service';
import { FileMappingController } from './file-mapping.controller';
import { FileIngestStrategy } from './file-ingest.strategy';
import { PurchaseOrderStrategy } from './strategies/purchase-order.strategy';
import { ReceivingFileStrategy } from './strategies/receiving-file.strategy';
import { VendorMasterFileStrategy } from './strategies/vendor-master-file.strategy';
import { PendingContentActivities } from '@/workflows/activities/pending-content.activities';
import { MatchingModule } from '@/accounts-payable/matching/matching.module';
import { InvoicesModule } from '@/accounts-payable/documents/invoices/invoices.module';
import { CompanyModule } from '@/company/company.module';
import { ColumnMappingEngine } from './column-mapping.engine';
import { EMBEDDINGS } from '../embeddings/embeddings.provider';
import { ConfigService } from '@nestjs/config';
import { NoopEmbeddingsProvider } from '../embeddings/noop-embeddings.provider';
import { CachedEmbeddingsProvider } from '../embeddings/cached-embeddings.provider';
import { VertexEmbeddingsProvider } from '../embeddings/vertex-embeddings.provider';
import { OpenAIEmbeddingsProvider } from '../embeddings/openai-embeddings.provider';
import { GeminiEmbeddingsProvider } from '../embeddings/gemini-embeddings.provider';
import { CohereEmbeddingsProvider } from '../embeddings/cohere-embeddings.provider';
import { InvoiceDocumentAiService } from './invoice-processing/invoice-document-ai.service';
import { DocumentAiInvoiceExtractor } from './invoice-processing/document-ai/document-ai.invoice-extractor';
import { InvoiceToleranceService } from './invoice-processing/invoice-tolerance.service';
import { PrismaInvoiceRepository } from './invoice-processing/prisma-invoice.repository';
import { VendorResolverService } from './invoice-processing/vendor-resolver.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { OutboxService } from '@/common/events/outbox.service';
import { DocumentProcessorServiceClient } from '@google-cloud/documentai';

/**
 * Module to wire up file ingestion pipeline and strategies.
 */
@Module({
  imports: [
    PrismaModule,
    PurchaseOrdersModule,
    VendorsModule,
    MatchingModule,
    InvoicesModule,
    CompanyModule,
  ],
  providers: [
    // Invoice PDF ingestion stack
    DomainEventBus,
    OutboxService,
    DocumentAiInvoiceExtractor,
    InvoiceToleranceService,
    PrismaInvoiceRepository,
    VendorResolverService,
    InvoiceDocumentAiService,
    {
      provide: 'INVOICE_EXTRACTOR',
      useExisting: DocumentAiInvoiceExtractor,
    },
    {
      provide: 'DOC_AI_CLIENT',
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => {
        if (cfg.get<string>('SKIP_DOC_AI') === 'true') {
          // Return a minimal stub when Document AI is disabled
          return { processDocument: async () => ({}) } as Partial<DocumentProcessorServiceClient>;
        }
        const client = new DocumentProcessorServiceClient();
        return client; // underlying lib already has retries
      },
    },
    {
      provide: 'INVOICE_REPOSITORY',
      useExisting: PrismaInvoiceRepository,
    },
    // Core ingestion service
    BaseFileIngestService,
    // File mapping service
    FileMappingService,
    // Purchase order strategy
    PurchaseOrderStrategy,
    // Receiving file strategy
    ReceivingFileStrategy,
    // Vendor master file strategy
    VendorMasterFileStrategy,
    // Activities for pending content workflow
    PendingContentActivities,
    // Expose all strategies for injection
    {
      provide: 'FILE_INGEST_STRATEGIES',
      useFactory: (
        po: PurchaseOrderStrategy,
        rf: ReceivingFileStrategy,
        vm: VendorMasterFileStrategy,
      ): FileIngestStrategy[] => [po, rf, vm],
      inject: [
        PurchaseOrderStrategy,
        ReceivingFileStrategy,
        VendorMasterFileStrategy,
      ],
    },
    ColumnMappingEngine,
    {
      provide: EMBEDDINGS,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const providerName = config
          .get<string>('EMBEDDINGS_PROVIDER', 'gemini')
          .toLowerCase();

        if (['noop', 'none', 'disabled'].includes(providerName)) {
          return new NoopEmbeddingsProvider();
        }

        let underlying: any; // Will be typed to EmbeddingsProvider below.
        switch (providerName) {
          case 'openai':
            underlying = new OpenAIEmbeddingsProvider(config);
            break;
          case 'gemini':
            underlying = new GeminiEmbeddingsProvider();
            break;
          case 'cohere':
            underlying = new CohereEmbeddingsProvider(config);
            break;
          case 'vertex':
          default:
            underlying = new VertexEmbeddingsProvider();
            break;
        }

        // Wrap with cache & metrics
        const batchSize = Number(config.get('EMBEDDINGS_BATCH_SIZE', 100));
        const concurrency = Number(config.get('EMBEDDINGS_CONCURRENCY', 5));
        return new CachedEmbeddingsProvider(
          // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
          underlying,
          providerName,
          batchSize,
          concurrency,
        );
      },
    },
  ],
  exports: [
    BaseFileIngestService,
    ColumnMappingEngine,
    FileMappingService,
    EMBEDDINGS,
    InvoiceDocumentAiService,
    InvoiceToleranceService,
    PrismaInvoiceRepository,
    DomainEventBus,
    PendingContentActivities,
  ],
  controllers: [FileMappingController],
})
export class FileIngestModule {}
