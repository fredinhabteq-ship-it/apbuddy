import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { SftpProvisioningService } from './sftp-provisioning.service';
import { SftpEventsController } from './sftp-events.controller';
// Import CSV ingestion modules for ERP file processing
import { FileIngestModule } from '@/common/file-ingest/file-ingest.module';

@Module({
  imports: [
    HttpModule,
    // Unified file ingestion pipeline
    FileIngestModule,
  ],
  controllers: [
    // Controller for SFTP-related Pub/Sub events
    SftpEventsController,
  ],
  providers: [SftpProvisioningService],
  exports: [SftpProvisioningService],
})
export class SftpModule {}
