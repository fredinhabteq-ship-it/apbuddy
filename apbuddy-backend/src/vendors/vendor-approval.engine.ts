import { Injectable } from '@nestjs/common';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { ApprovalDecision, IApprovalEngine } from '@/common/approval/approval-engine.interface';

/**
 * Extremely light-weight approval engine for vendor onboarding – any user on
 * the roster can approve or reject, no clearance levels.
 */
@Injectable()
export class VendorApprovalEngine implements IApprovalEngine {
  readonly type = 'vendor' as const;

  constructor(private readonly eventBus: DomainEventBus) {}

  /**
   * No pre-population of approval rows is required – the roster is resolved at
   * decision time.  We therefore treat this as a no-op.
   */
  async createApprovals(): Promise<void> {
    /* noop */
  }

  /** Emit a domain event so the vendor workflow can transition state. */
  async recordDecision(
    vendorId: number,
    approverId: number,
    decision: ApprovalDecision,
  ): Promise<void> {
    this.eventBus.emit('vendorApprovalSubmitted', {
      vendorId,
      approverId,
      approved: decision === 'approve',
    });
  }
}
