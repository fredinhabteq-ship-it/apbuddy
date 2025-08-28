import { Module, Inject } from '@nestjs/common';
import { FileIngestModule } from '@/common/file-ingest/file-ingest.module';
import { VendorsModule } from '@/vendors/vendors.module';
import { PubSubController } from './pubsub.controller';
import { SftpEventsHandler } from './sftp-events.handler';
import { IncomingEmailHandler } from './incoming-email.handler';
import { TemporalSignalListener } from './temporal-signal.listener';
import { TemporalModule } from '@/temporal/temporal.module';
import { Connection } from '@temporalio/client';

/**
 * PubSubModule wires up the HTTP controller that receives push messages from
 * Google Pub/Sub and delegates processing to topic-specific handlers.
 */
@Module({
  imports: [
    FileIngestModule,
    VendorsModule,
    TemporalModule, // makes the singleton available here
  ],
  controllers: [PubSubController],
  providers: [
    SftpEventsHandler,
    IncomingEmailHandler,
    TemporalSignalListener,

    /**
     * Re-export the already-created Connection so downstream
     * code can `@Inject(Connection)` without spinning up a
     * new channel.  No new network traffic here!
     */
    {
      provide: Connection,
      useExisting: 'TEMPORAL_CONNECTION',
    },
  ],
  exports: [
    SftpEventsHandler,
    IncomingEmailHandler,
    TemporalSignalListener,
    Connection, // downstream modules get the same instance
  ],
})
export class PubSubModule {}
