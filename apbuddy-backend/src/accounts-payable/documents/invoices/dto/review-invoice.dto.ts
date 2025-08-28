import {
  IsString,
  IsOptional,
  IsDateString,
  IsArray,
  ValidateNested,
  IsNumber,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';

/** DTO for line items in review. */
export class LineItemDto {
  @IsOptional()
  @IsString()
  sku?: string;

  @IsString()
  description: string;

  @IsNumber()
  quantity: number;

  @IsNumber()
  unitPrice: number;

  @IsOptional()
  @IsString()
  unitOfMeasure?: string;
}

/** DTO for manual invoice review submission. */
export class ReviewInvoiceDto {
  @IsString()
  invoiceNumber: string;

  @IsDateString()
  invoiceDate: string;

  @IsOptional()
  @IsString()
  purchaseOrderNumber?: string;

  @IsOptional()
  @IsNumber()
  tax?: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LineItemDto)
  lineItems: LineItemDto[];
}
