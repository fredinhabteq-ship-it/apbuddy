import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  Put,
  Res,
  Req,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UseAbility } from '../common/decorators/use-ability.decorator';
import { SignInDto } from './dto/sign-in.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { AbilityFactory } from '@/casl/ability.factory';

@Controller('users')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    private readonly abilityFactory: AbilityFactory,
  ) {}

  @Post('sign-in')
  async signIn(
    @Body() signInDto: SignInDto,
    @Res({ passthrough: true }) res: Response
  ) {
    const { accessToken, user, rules } = await this.authService.signIn(signInDto);

    const isProd = this.configService.get<string>('NODE_ENV') === 'production';
    // Set the token as an HttpOnly cookie
    res.cookie('auth_token', accessToken, {
      secure: isProd,
      sameSite: isProd ? 'lax' : 'none',
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    return { user, rules };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';
    res.cookie('auth_token', '', {
      secure: isProd,
      sameSite: isProd ? 'lax' : 'none',
      httpOnly: true,
      maxAge: 0,
    });
    return { message: 'Logged out' };
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @UseAbility('manage', 'User')
  create(@Body() createUserDto: CreateUserDto) {
    return this.authService.create(createUserDto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @UseAbility('read', 'User')
  findAll() {
    return this.authService.findAll();
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMe(@Req() req: any) {
    const ability = this.abilityFactory.createForUser({ roles: req.user.roles });
    return { user: req.user, rules: ability.rules };
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @UseAbility('read', 'User')
  findOne(@Param('id') id: string) {
    return this.authService.findOne(+id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @UseAbility('manage', 'User')
  async update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    return this.authService.update(+id, updateUserDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @UseAbility('manage', 'User')
  remove(@Param('id') id: string) {
    return this.authService.remove(+id);
  }

  @Get('roles')
  @UseGuards(JwtAuthGuard)
  getRoles() {
    return this.authService.getAssignableRoles();
  }

  @Post('password/reset')
  requestPasswordReset(
    @Query('reset') reset: boolean,
    @Body('email') email: string,
  ) {
    return this.authService.requestPasswordReset(email);
  }

  @Put('password')
  resetPassword(@Body() resetDto: { code: string; password: string }) {
    return this.authService.resetPassword(resetDto.code, resetDto.password);
  }

  @Get('company/:companyId')
  @UseGuards(JwtAuthGuard)
  @UseAbility('read', 'User')
  getUsersByCompany(@Param('companyId') companyId: string) {
    return this.authService.findByCompany(+companyId);
  }

  @Post('two-factor/setup')
  @UseGuards(JwtAuthGuard)
  setupTwoFactor(@Req() req: any) {
    return this.authService.generateTwoFactorSecret(req.user.id);
  }

  @Post('two-factor/enable')
  @UseGuards(JwtAuthGuard)
  enableTwoFactor(@Req() req: any, @Body('code') code: string) {
    return this.authService.enableTwoFactor(req.user.id, code);
  }
}
