import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Mailgun from 'mailgun.js';

/**
 * Service for sending emails via Mailgun.
 */
@Injectable()
export class EmailsService {
  private readonly logger = new Logger(EmailsService.name);
  private readonly apiKey: string;
  private readonly domain: string;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('MAILGUN_API_KEY') || '';
    this.domain = this.config.get<string>('MAILGUN_DOMAIN') || '';
    const defaultFrom = this.domain
      ? `AP Buddy <no-reply@${this.domain}>`
      : 'AP Buddy <no-reply@localhost>';
    this.from = this.config.get<string>('MAILGUN_FROM', defaultFrom);
  }

  /**
   * Send an email via Mailgun HTTP API.
   * @param to Recipient email address
   * @param subject Email subject
   * @param text Plain text body
   * @param html Optional HTML body
   */
  async sendMail(
    to: string,
    subject: string,
    text: string,
    html?: string,
  ): Promise<void> {
    if (!this.apiKey || !this.domain) {
      this.logger.error('Mailgun API key or domain is not configured');
      return;
    }
    const mailgun = new Mailgun(FormData);
    const mg = mailgun.client({ username: 'api', key: this.apiKey });
    try {
      await mg.messages.create(this.domain, {
        from: this.from,
        to,
        subject,
        text,
        ...(html ? { html } : {}),
      });
      this.logger.log(`Email sent to ${to}: ${subject}`);
    } catch (err) {
      this.logger.error(`Failed to send email to ${to}`, err);
    }
  }
}
