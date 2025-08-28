import { UserRole } from '@/generated/prisma/client';
import {
  IsEmail,
  IsString,
  IsEnum,
  IsNumber,
  MinLength,
  IsOptional,
} from 'class-validator';

export class CreateUserDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  name: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsNumber()
  companyId: number;
}
