import { Body, Controller, HttpCode, Logger, Post, Req } from '@nestjs/common';
import { IncomingEmailHandler } from './incoming-email.handler';
import { PubSubHandler } from './pubsub.handler';
import { SftpEventsHandler } from './sftp-events.handler';

interface PushEnvelope {
  message: {
    data: string;
    attributes?: Record<string, string>;
  };
}

@Controller()
export class PubSubController {
  private readonly logger = new Logger(PubSubController.name);

  private readonly handlers: Record<string, PubSubHandler>;

  constructor(
    sftpEventsHandler: SftpEventsHandler,
    incomingEmailHandler: IncomingEmailHandler,
  ) {
    // Register available topic handlers so we can look them up at runtime.
    this.handlers = {
      [sftpEventsHandler.topic]: sftpEventsHandler,
      [incomingEmailHandler.topic]: incomingEmailHandler,
    };
  }

  @Post('pubsub/process')
  @HttpCode(204) // ACK immediately
  async handle(@Body() body: PushEnvelope, @Req() req: any) {
    try {
      const topic = this.extractTopic(req.headers['ce-source']);
      this.logger.log(`Pub/Sub topic resolved to '${topic}'`);

      const payload = this.decodePayload(body);
      this.logger.log('Received Pub/Sub payload', payload);

      const handler = this.handlers[topic];
      if (!handler) {
        this.logger.warn(`No handler registered for topic '${topic}'`);
        return;
      }

      await handler.handle(payload);
    } catch (err) {
      this.logger.error('Fatal error in Pub/Sub handler', err);
    }
  }

  /**
   * Extract the topic name from the full `ce-source` header.
   * Examples:
   *   'projects/app/topics/sftp-events'  -> 'sftp-events'
   *   undefined or malformed            -> 'unknown'
   */
  private extractTopic(ceSource?: string): string {
    if (!ceSource) return 'unknown';
    const parts = ceSource.split('/');
    return parts[parts.length - 1] || 'unknown';
  }

  /**
   * Decode and parse the Pub/Sub push message payload.
   */
  private decodePayload(body: PushEnvelope): any {
    const raw = Buffer.from(body.message.data, 'base64').toString('utf-8');
    try {
      return JSON.parse(raw);
    } catch {
      throw new Error('Bad JSON');
    }
  }
}
