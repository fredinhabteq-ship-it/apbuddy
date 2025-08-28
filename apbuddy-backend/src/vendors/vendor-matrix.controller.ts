import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { UseAbility } from '@/common/decorators/use-ability.decorator';
import { VendorMatrixService } from './vendor-matrix.service';
import { CreateVendorMatrixDto } from './dto/create-vendor-matrix.dto';
import { checkCompanyAccess } from '@/common/utils/company-access.util';
import { PrismaService } from '@/prisma/prisma.service';

@Controller('vendor-matrix')
@UseGuards(JwtAuthGuard)
export class VendorMatrixController {
  constructor(
    private readonly service: VendorMatrixService,
    private readonly prisma: PrismaService,
  ) {}

  @Get(':companyId')
  @UseAbility('manage', 'VendorMatrix')
  async findAll(
    @Param('companyId', ParseIntPipe) companyId: number,
    @Req() req: any,
  ) {
    await checkCompanyAccess(req, companyId, this.prisma);
    return this.service.findAll(companyId);
  }

  @Post(':companyId')
  @UseAbility('manage', 'VendorMatrix')
  async create(
    @Param('companyId', ParseIntPipe) companyId: number,
    @Body() dto: CreateVendorMatrixDto,
    @Req() req: any,
  ) {
    await checkCompanyAccess(req, companyId, this.prisma);
    return this.service.create(companyId, dto);
  }

  @Patch(':companyId/:id')
  @UseAbility('manage', 'VendorMatrix')
  async update(
    @Param('companyId', ParseIntPipe) companyId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateVendorMatrixDto,
    @Req() req: any,
  ) {
    await checkCompanyAccess(req, companyId, this.prisma);
    return this.service.update(id, companyId, dto);
  }

  @Delete(':companyId/:id')
  @UseAbility('manage', 'VendorMatrix')
  async remove(
    @Param('companyId', ParseIntPipe) companyId: number,
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    await checkCompanyAccess(req, companyId, this.prisma);
    return this.service.remove(id, companyId);
  }
}
