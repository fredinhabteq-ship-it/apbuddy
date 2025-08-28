import { IsString, IsOptional, IsEnum } from 'class-validator';
import { PaymentMethod } from '@/generated/prisma/client';

export class VendorOnboardingDto {
  @IsString()
  token: string;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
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

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;
}
