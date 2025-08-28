import { Module } from '@nestjs/common';
import { PrismaModule } from '@/prisma/prisma.module';
import { CompanyModule } from '@/company/company.module';
import { LineItemMatchingEngine } from './line-item-matching.engine';
import { OneWayMatchingStrategy } from './strategies/one-way.strategy';
import { TwoWayMatchingStrategy } from './strategies/two-way.strategy';
import { ThreeWayMatchingStrategy } from './strategies/three-way.strategy';
import { MatchingProcessor } from './matching-processor';
import { LlmClient } from '@/common/llm/llm.client';
import { MatchingActivities } from '@/workflows/activities/matching.activities';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { OutboxService } from '@/common/events/outbox.service';
import { EMBEDDINGS } from '@/common/embeddings/embeddings.provider';
import { makeEmbeddingsProvider } from '@/common/embeddings';
import { ConfigService } from '@nestjs/config';

/**
 * Module to wire up invoice matching strategies and processor.
 */
@Module({
  imports: [PrismaModule, CompanyModule],
  providers: [
    DomainEventBus,
    OutboxService,
    OneWayMatchingStrategy,
    TwoWayMatchingStrategy,
    ThreeWayMatchingStrategy,
    MatchingProcessor,
    LineItemMatchingEngine,
    {
      provide: LlmClient,
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => new LlmClient(cfg),
    },
    // Temporal worker activity provider
    MatchingActivities,
    {
      provide: EMBEDDINGS,
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => makeEmbeddingsProvider(cfg),
    },
    {
      provide: 'MATCHING_STRATEGIES',
      useFactory: (
        one: OneWayMatchingStrategy,
        two: TwoWayMatchingStrategy,
        three: ThreeWayMatchingStrategy,
      ) => [one, two, three],
      inject: [
        OneWayMatchingStrategy,
        TwoWayMatchingStrategy,
        ThreeWayMatchingStrategy,
      ],
    },
  ],
  exports: [MatchingProcessor, MatchingActivities],
})
export class MatchingModule {}
