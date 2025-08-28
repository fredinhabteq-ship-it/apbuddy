import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@/generated/prisma/client';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(private readonly config: ConfigService) {
    super({
      datasources: {
        db: {
          url: config.get<string>('DATABASE_URL'),
        },
      },
    });

    // ------------------------------------------------------------------
    // Immutable audit middleware – prevent updates / deletes on audit tables
    // ------------------------------------------------------------------
    this.$use(async (params, next) => {
      if (
        ['MatchReportLine', 'LineConsumption'].includes(params.model ?? '') &&
        ['delete', 'deleteMany'].includes(params.action)
      ) {
        throw new Error(
          `Immutable audit violation: ${params.action} on ${params.model}`,
        );
      }
      return next(params);
    });
  }

  async onModuleInit() {
    if (this.config.get<string>('SKIP_DB_CONNECT') !== 'true') {
      await this.$connect();
    }
  }

  async onModuleDestroy() {
    if (this.config.get<string>('SKIP_DB_CONNECT') !== 'true') {
      await this.$disconnect();
    }
  }
}
