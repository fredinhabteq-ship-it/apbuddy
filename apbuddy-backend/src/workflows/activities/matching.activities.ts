import { Injectable } from '@nestjs/common';
import { MatchingProcessor } from '@/accounts-payable/matching/matching-processor';
import { CompanyConfigService } from '@/company/company-config.service';

@Injectable()
export class MatchingActivities {
  constructor(
    private readonly processor: MatchingProcessor,
    private readonly cfg: CompanyConfigService,
  ) {}

  /**
   * Run invoice matching at specified level
   * @param invoiceId Invoice identifier
   * @param matchingLevel 1 = manual review, 2 = two-way, 3 = three-way
   */
  async runMatching(
    invoiceId: number,
    matchingLevel: 1 | 2 | 3,
  ): Promise<boolean> {
    return this.processor.attemptMatch(invoiceId, matchingLevel);
  }

  async flagNeedsReview(invoiceId: number): Promise<void> {
    await this.processor.flagNeedsReview(invoiceId);
  }

  /**
   * Fetch PO/RF wait timeouts for a company.
   */
  async getWaitTimeoutConfig(
    companyId: number,
  ): Promise<{ poTimeoutMs: number; rfTimeoutMs: number }> {
    return this.cfg.getWaitTimeouts(companyId);
  }

  /**
   * Refresh cached matching thresholds after a tolerance config update.  This
   * is a no-op on the worker side but allows the Workflow to trigger it and
   * keep long-running processes in sync without restart.
   */
  async refreshMatchingThresholds(companyId: number): Promise<void> {
    await this.processor.refreshThresholdCache(companyId);
  }
}
