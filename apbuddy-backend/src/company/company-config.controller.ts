import {
  Controller,
  Get,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { CompanyConfigService } from './company-config.service';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { UseAbility } from '@/common/decorators/use-ability.decorator';
import { ConfigValueDto } from './dto/config-value.dto';
import { checkCompanyAccess } from '@/common/utils/company-access.util';
import { PrismaService } from '@/prisma/prisma.service';

@Controller('company/:companyId/config')
@UseGuards(JwtAuthGuard)
export class CompanyConfigController {
  constructor(
    private readonly svc: CompanyConfigService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @UseAbility('manage', 'CompanyConfig')
  async list(@Param('companyId') companyId: string, @Req() req: any) {
    await checkCompanyAccess(req, +companyId, this.prisma);
    return this.svc.list(+companyId);
  }

  @Put(':key')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseAbility('manage', 'CompanyConfig')
  async set(
    @Param('companyId') companyId: string,
    @Param('key') key: string,
    @Body() dto: ConfigValueDto,
    @Req() req: any,
  ) {
    await checkCompanyAccess(req, +companyId, this.prisma);
    await this.svc.set(+companyId, key, dto.value);
  }

  @Delete(':key')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseAbility('manage', 'CompanyConfig')
  async delete(
    @Param('companyId') companyId: string,
    @Param('key') key: string,
    @Req() req: any,
  ) {
    await checkCompanyAccess(req, +companyId, this.prisma);
    await this.svc.delete(+companyId, key);
  }
}
