import { Injectable } from '@nestjs/common';
import { Subject, Observable } from 'rxjs';
import { MessageEvent } from '@nestjs/common';

/**
 * Service to manage SSE streams for invoice events.
 */
@Injectable()
export class InvoiceStreamService {
  private streams = new Map<number, Subject<MessageEvent>>();

  /**
   * Get or create an Observable stream for a given invoice ID.
   */
  getStream(id: number): Observable<MessageEvent> {
    if (!this.streams.has(id)) {
      this.streams.set(id, new Subject<MessageEvent>());
    }
    return this.streams.get(id)!.asObservable();
  }

  /**
   * Push an event to subscribers of the given invoice ID.
   */
  pushEvent(id: number, data: any) {
    if (!this.streams.has(id)) {
      this.streams.set(id, new Subject<MessageEvent>());
    }
    const subject = this.streams.get(id)!;
    subject.next({ data });
  }
}
