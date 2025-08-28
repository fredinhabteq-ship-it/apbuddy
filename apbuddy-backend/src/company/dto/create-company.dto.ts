import {
  IsString,
  IsOptional,
  IsNumber,
  IsArray,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { MatchingType } from '@/generated/prisma/client';

export class CreateCompanyDto {
  @IsString()
  name: string;

  @IsString()
  entity: string;

  @IsString()
  tid: string;

  @IsString()
  locationCode: string;

  @IsOptional()
  @IsNumber()
  organizationId?: number;

  @IsOptional()
  @IsBoolean()
  isOrganization?: boolean;

  @IsArray()
  @IsString({ each: true })
  addresses: string[];

  @IsOptional()
  @IsEnum(MatchingType)
  matchingType?: MatchingType;

  invoiceApprovalMatrix?: string;
}
