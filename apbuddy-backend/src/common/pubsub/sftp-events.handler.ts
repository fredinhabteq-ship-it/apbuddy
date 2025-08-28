import { Injectable, Logger } from '@nestjs/common';
import { BaseFileIngestService } from '@/common/file-ingest/base-file-ingest.service';
import { PubSubHandler } from './pubsub.handler';

@Injectable()
export class SftpEventsHandler implements PubSubHandler {
  readonly topic = 'sftp-events';

  private readonly logger = new Logger(SftpEventsHandler.name);

  constructor(private readonly ingestService: BaseFileIngestService) {}

  async handle(payload: any): Promise<void> {
    const { bucket, name } = payload;

    if (!bucket || !name) {
      this.logger.warn('Missing bucket or name in SFTP event payload');
      return;
    }

    const gcsUri = `gs://${bucket}/${name}`;
    const parts = name.split('/');
    const companyId = Number(parts[0]);
    const fileType = parts[1]?.toLowerCase();

    // todo: evaluate performance, possibly store in memorystore
    if (await this.ingestService.isAlreadyProcessed(companyId, fileType, gcsUri)) {
      this.logger.log(`File already processed: ${gcsUri}`);
      return;
    }

    this.logger.log(
      `Processing SFTP event: companyId=${companyId}, fileType=${fileType}, bucket=${bucket}, name=${name}`,
    );

    await this.ingestService.ingest(companyId, fileType, gcsUri);
  }
}
