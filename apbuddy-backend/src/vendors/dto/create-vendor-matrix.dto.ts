import { IsString, IsBoolean, IsOptional, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateVendorMatrixApproverDto } from './create-vendor-matrix-approver.dto';

export class CreateVendorMatrixDto {
  @IsString()
  name: string;

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateVendorMatrixApproverDto)
  approvers: CreateVendorMatrixApproverDto[];
}
