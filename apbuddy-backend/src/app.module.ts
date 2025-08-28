import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ConfigService } from '@nestjs/config';
import { validate } from './config/env.validation';
import { ThrottlerModule } from '@nestjs/throttler';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ThrottlerModuleOptions } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
// Pub/Sub processing module
import { PubSubModule } from '@/common/pubsub/pubsub.module';
import { TemporalModule } from '@/temporal/temporal.module';
import { TemporalSignalListener } from '@/common/pubsub/temporal-signal.listener';
import { OutboxService } from '@/common/events/outbox.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { AccountsPayableModule } from './accounts-payable/accounts-payable.module';
import { EmailsModule } from './emails/emails.module';
import { CompanyModule } from './company/company.module';
import { GlCodesModule } from './gl-codes/gl-codes.module';
import { ApprovalModule } from './accounts-payable/approval/approval.module';
import { SftpModule } from './sftp/sftp.module';
import { FileIngestModule } from './common/file-ingest/file-ingest.module';
import { MatchingModule } from './accounts-payable/matching/matching.module';
import { PaymentModule } from './payment/payment.module';
import { VendorsModule } from './vendors/vendors.module';
import { WorkflowSimulatorModule } from './workflow-simulator/workflow-simulator.module';

@Module({
  imports: [
    AuthModule,
    PrismaModule,
    AccountsPayableModule,
    CompanyModule,
    SftpModule,
    GlCodesModule,
    EmailsModule,
    // SFTP CSV ingestion pipeline
    FileIngestModule,
    // Invoice matching strategies and processor
    MatchingModule,
    // Approval handled by Temporal workflows
    ApprovalModule,
    // Payment approval & export
    PaymentModule,
    // Vendor portal services
    VendorsModule,
    // Simulate workflows for testing and development
    WorkflowSimulatorModule,
    // Pub/Sub push message processing
    PubSubModule,
    // Cron jobs and scheduled tasks
    ScheduleModule.forRoot(),
    TemporalModule.forRoot(),
    // Load environment variables from .env file, validate and make global
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env'], validate }),
    // Throttling for rate limiting: default 100 requests per minute
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): ThrottlerModuleOptions => ([{
        ttl: config.get<number>('THROTTLE_TTL', 60),
        limit: config.get<number>('THROTTLE_LIMIT', 100),
      }]),
    }),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Global rate limiting guard
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    OutboxService,
    DomainEventBus,
    // Listens to Pub/Sub and signals Temporal workflows (self-disables if flag off)
    TemporalSignalListener,
    // Activities are provided via Matching/Approval modules for Temporal workers –
    // not needed in main web app providers.
  ],
})
export class AppModule {}
