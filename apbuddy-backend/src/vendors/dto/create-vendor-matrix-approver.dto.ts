import { IsNumber } from 'class-validator';

/**
 * Payload for adding an approver to a VendorMatrix.
 * References a CompanyUser through its composite key (companyId + userId).
 */
export class CreateVendorMatrixApproverDto {
  /** ID of the company the approver belongs to. Must match the VendorMatrix company. */
  @IsNumber()
  companyId: number;

  /** User ID of the approver. */
  @IsNumber()
  userId: number;

}
