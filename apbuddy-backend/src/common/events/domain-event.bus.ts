import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter } from 'events';
import { OutboxService } from './outbox.service';

@Injectable()
export class DomainEventBus extends EventEmitter {
  private readonly logger = new Logger(DomainEventBus.name);

  constructor(private readonly outbox: OutboxService) {
    super();
  }

  /**
   * Publish an event both to in-memory listeners (for local unit tests) and to
   * the Outbox table for durable, cross-service delivery.
   */
  override emit(event: string | symbol, ...args: any[]): boolean {
    // Persist asynchronously; fire-and-forget for performance – failures will
    // surface via logs and metrics but will not block request path.
    this.outbox
      .enqueue(
        this.extractAggregate(String(event)),
        String(event),
        args[0] ?? {},
      )
      .catch((err) => {
        this.logger.error('Failed to enqueue outbox row', err);
      });

    return super.emit(event, ...args);
  }

  private extractAggregate(eventType: string): string {
    // Convention: <aggregate><eventName>, e.g. invoiceProcessed → Invoice.
    // First capital sequence until lowercase.
    const match = eventType.match(/^[a-z]+/i);
    return match
      ? match[0].charAt(0).toUpperCase() + match[0].slice(1)
      : 'Unknown';
  }
}
