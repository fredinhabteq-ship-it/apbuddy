import {
  IsString,
  IsBoolean,
  IsOptional,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CreatePaymentMatrixApproverDto } from './create-payment-matrix-approver.dto';

export class CreatePaymentMatrixDto {
  @IsString()
  name: string;

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePaymentMatrixApproverDto)
  approvers: CreatePaymentMatrixApproverDto[];
}
