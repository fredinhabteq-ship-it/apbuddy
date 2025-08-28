import {
  IsString,
  IsNumber,
  IsOptional,
  IsEmail,
  IsEnum,
} from 'class-validator';
import { VendorStatus, ToleranceType } from '@/generated/prisma/client';

export class CreateVendorDto {
  @IsNumber()
  companyId: number;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  erpId?: string;

  @IsEnum(VendorStatus)
  status: VendorStatus;

  @IsOptional()
  @IsEnum(ToleranceType)
  toleranceType?: ToleranceType;

  @IsOptional()
  @IsNumber()
  toleranceValue?: number;

  @IsOptional()
  @IsString()
  priceToleranceTiers?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  administrativeArea?: string;

  @IsOptional()
  @IsString()
  locality?: string;

  @IsOptional()
  @IsString()
  postalCode?: string;

  @IsOptional()
  @IsString()
  paymentTerms?: string;
}
