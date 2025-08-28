import { Injectable, Logger } from '@nestjs/common';
import {
  ApprovalService,
  ApprovalEntry,
} from '@/accounts-payable/approval/approval.service';

/**
 * Activities for invoice approval workflow.
 */
@Injectable()
export class ApprovalActivities {
  private readonly logger = new Logger(ApprovalActivities.name);

  constructor(private readonly approvalService: ApprovalService) {}
  /**
   * Fetch the approval matrix and filter approvers by invoice amount.
   */
  async fetchMatrix(
    companyId: number,
    invoiceId: number,
  ): Promise<{ mode: string; entries: ApprovalEntry[] }> {
    return this.approvalService.fetchMatrix(companyId, invoiceId);
  }

  /**
   * Create Approval records in the database.
   */
  async createApprovals(
    companyId: number,
    invoiceId: number,
  ): Promise<void> {
    return this.approvalService.createApprovals(companyId, invoiceId);
  }

  /**
   * Send an approval request to the approver (e.g., via email).
   */
  async sendApprovalRequest(
    invoiceId: number,
    approverId: number,
  ): Promise<void> {
    return this.approvalService.sendApprovalRequest(invoiceId, approverId);
  }

  /**
   * Record a single approver's response.
   */
  async recordApprovalResponse(
    invoiceId: number,
    approverId: number,
    approved: boolean,
  ): Promise<void> {
    return this.approvalService.recordApprovalResponse(
      invoiceId,
      approverId,
      approved,
    );
  }

  /**
   * Finalize approval workflow by marking invoice and approvals.
   */
  async finalizeApproval(invoiceId: number, approved: boolean): Promise<void> {
    return this.approvalService.finalizeApproval(invoiceId, approved);
  }

  /** Reminder / escalation helpers exposed to workflow */
  async getReminderConfig(companyId: number) {
    return this.approvalService.getReminderConfig(companyId);
  }

  async sendReminder(invoiceId: number, approverId: number, attempt: number) {
    return this.approvalService.sendReminder(invoiceId, approverId, attempt);
  }

  async sendEscalation(invoiceId: number, approverId: number) {
    return this.approvalService.sendEscalation(invoiceId, approverId);
  }
}
