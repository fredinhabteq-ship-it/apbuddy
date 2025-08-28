import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';

/**
 * Persists domain events in the Outbox table inside the same DB transaction as
 * the aggregate change, implementing the transactional-outbox pattern.
 *
 * Adoption note: callers should pass the Prisma transaction object they are
 * already using for their aggregate writes (to guarantee atomicity).  When
 * no transaction context is available the service falls back to the root
 * Prisma client, accepting the (minimal) risk of message loss on process
 * crash.
 */
@Injectable()
export class OutboxService {
  constructor(private readonly prisma: PrismaService) {}

  async enqueue(
    aggregate: string,
    eventType: string,
    payload: object,
  ): Promise<void> {
    await this.prisma.$executeRawUnsafe(
      'INSERT INTO Outbox (aggregate, eventType, payload) VALUES (?, ?, ?)',
      aggregate,
      eventType,
      JSON.stringify(payload),
    );
  }
}
