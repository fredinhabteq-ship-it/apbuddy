import { Module } from '@nestjs/common';
import { FileIngestModule } from '@/common/file-ingest/file-ingest.module';
import { ReceivingFilesService } from './receiving-files.service';
import { ReceivingFilesController } from './receiving-files.controller';

@Module({
  imports: [FileIngestModule],
  providers: [ReceivingFilesService],
  controllers: [ReceivingFilesController],
  exports: [ReceivingFilesService],
})
export class ReceivingFilesModule {}
