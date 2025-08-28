import { IsString, IsOptional } from 'class-validator';

export class UpdateGlCodeDto {
  @IsString()
  @IsOptional()
  code?: string;

  @IsString()
  @IsOptional()
  description?: string;
}
