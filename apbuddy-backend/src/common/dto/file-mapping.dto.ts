import { IsString, IsArray, IsNotEmpty } from 'class-validator';

export class FileMappingDto {
  @IsString()
  @IsNotEmpty()
  fileType: string;

  @IsArray()
  @IsString({ each: true })
  headers: string[];
}

export class InvoiceApprovalMatrixDto {
  @IsNotEmpty()
  companyId: number;

  minAmount: number;
  maxAmount: number;
  roleRequired: string;
}
