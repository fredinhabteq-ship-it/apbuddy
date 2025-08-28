import { IsString, IsNotEmpty } from 'class-validator';

export class ConfigValueDto {
  @IsString()
  @IsNotEmpty()
  value: string;
}
