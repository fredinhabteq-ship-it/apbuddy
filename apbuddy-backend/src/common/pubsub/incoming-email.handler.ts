import { Injectable, Logger } from '@nestjs/common';
import { InvoiceDocumentAiService } from '@/common/file-ingest/invoice-processing/invoice-document-ai.service';
import { PubSubHandler } from './pubsub.handler';

interface IncomingEmailPayload {
  gcsUri: string;
  companyId: number;
  vendorId?: number | null;
}

@Injectable()
export class IncomingEmailHandler implements PubSubHandler {
  readonly topic = 'incoming-email';

  private readonly logger = new Logger(IncomingEmailHandler.name);

  constructor(
    private readonly invoiceDocumentAiService: InvoiceDocumentAiService,
  ) {}

  async handle(payload: IncomingEmailPayload): Promise<void> {
    const { gcsUri, companyId, vendorId } = payload;

    if (!gcsUri || !companyId) {
      this.logger.warn('Invalid incoming-email payload');
      return;
    }

    this.logger.log(
      `Processing Incoming Email event: gcsUri=${gcsUri}, companyId=${companyId}, vendorId=${vendorId}`,
    );

    try {
      const response = await this.invoiceDocumentAiService.processDocument({
        gcsUri,
        companyId,
        vendorId: vendorId ?? undefined,
      });
      this.logger.log(`Processed document, recordId=${response.recordId}`);
    } catch (error) {
      this.logger.error('Error processing incoming-email event', error);
    }
  }
}
