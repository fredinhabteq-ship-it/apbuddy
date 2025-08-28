import { Controller, Logger, Body } from '@nestjs/common';
import { BaseFileIngestService } from '@/common/file-ingest/base-file-ingest.service';

/**
 * Microservice subscriber for SFTP-related GCS events via Pub/Sub.
 */
@Controller()
export class SftpEventsController {
  private readonly logger = new Logger(SftpEventsController.name);
  constructor(private readonly ingestService: BaseFileIngestService) {}

  async handleSftpEvent(@Body() message: any) {
    this.logger.log('Received SFTP event');
    this.logger.log('RAW SFTP EVENT', JSON.stringify(message, null, 2));

    const payload = message.payload;
    const { bucket, name } = payload;
    if (!bucket || !name) {
      this.logger.error(
        'Invalid GCS notification payload, missing bucket or name',
        payload,
      );
      return;
    }
    const gcsUri = `gs://${bucket}/${name}`;
    const parts = name.split('/');
    const companyId = Number(parts[0]);
    const category = parts[1]?.toLowerCase();
    if (isNaN(companyId)) {
      this.logger.error(`Invalid companyId in path: ${parts[0]}`);
      return;
    }
    try {
      await this.ingestService.ingest(companyId, category, gcsUri);
    } catch (error) {
      this.logger.error(
        `Error ingesting SFTP file for company=${companyId}, category=${category}`,
        error,
      );
    }
  }
}
