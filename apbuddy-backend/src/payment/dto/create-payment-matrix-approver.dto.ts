import { IsNumber, IsOptional } from 'class-validator';

/**
 * Payload for adding an approver to a PaymentMatrix.
 * Mirrors the structure of InvoiceApprovalMatrixEntry by referencing a CompanyUser
 * through its composite key (companyId + userId).
 */
export class CreatePaymentMatrixApproverDto {
  /**
   * ID of the company the approver belongs to. Must match the PaymentMatrix company.
   */
  @IsNumber()
  companyId: number;

  /**
   * User ID of the approver.
   */
  @IsNumber()
  userId: number;

  /**
   * Maximum amount the approver can authorize for payment.
   */
  @IsNumber()
  clearance: number;

  /**
   * Optional ordering used when sequential approval is configured.
   */
  @IsNumber()
  @IsOptional()
  sequenceOrder?: number;
}
