/**
 * Generic approval engine contract used by the API layer so controllers can
 * interact with any type of approval (vendor onboarding, invoice, payment)
 * transparently.
 */

export type ApprovalDecision = 'approve' | 'reject';

export interface IApprovalEngine {
  /** Unique identifier for logging/telemetry */
  readonly type: 'vendor' | 'invoice' | 'payment';

  /**
   * Initialise approval records for the target entity.
   *
   * @param companyId Company that owns the object.
   * @param targetId  ID of the invoice, payment batch, or vendor.
   * @param amount    Optional monetary total (invoice / payment use-case).
   */
  createApprovals(
    companyId: number,
    targetId: number,
    amount?: number,
  ): Promise<void>;

  /**
   * Persist an approver decision.
   */
  recordDecision(
    targetId: number,
    approverId: number,
    decision: ApprovalDecision,
    comment?: string,
  ): Promise<void>;
}
