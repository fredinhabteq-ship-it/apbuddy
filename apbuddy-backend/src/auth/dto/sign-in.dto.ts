import { IsEmail, IsString, MinLength, IsOptional } from 'class-validator';

export class SignInDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  @IsOptional()
  twoFactorCode?: string;
}
