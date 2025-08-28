import {
  IsString,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsEnum,
  IsNotEmpty,
} from 'class-validator';
import { ApprovalMode } from '@/generated/prisma/client';

export class InvoiceApprovalMatrixDto {
  @IsNumber()
  @IsNotEmpty()
  companyId: number;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;

  @IsEnum(ApprovalMode)
  @IsNotEmpty()
  mode: ApprovalMode;
}

export class UpdateInvoiceApprovalMatrixDto extends InvoiceApprovalMatrixDto {
  @IsNumber()
  @IsNotEmpty()
  id: number;
}
