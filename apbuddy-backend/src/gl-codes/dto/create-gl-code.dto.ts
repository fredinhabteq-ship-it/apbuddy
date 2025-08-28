import { IsString, IsNumber, IsNotEmpty } from 'class-validator';

export class CreateGlCodeDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsNumber()
  @IsNotEmpty()
  companyId: number;
}
