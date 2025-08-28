export interface PubSubHandler {
  /**
   * The Pub/Sub topic this handler is responsible for. Should correspond to the
   * final segment of the `ce-source` header (e.g. `projects/…/topics/sftp-events` => `sftp-events`).
   */
  readonly topic: string;

  /**
   * Process a single Pub/Sub message payload.
   *
   * @param payload The decoded JSON payload from the Pub/Sub push message.
   */
  handle(payload: any): Promise<void>;
}
