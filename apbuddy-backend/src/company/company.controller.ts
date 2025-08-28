import {
  Controller,
  Get,
  Post,
  Body,
  Delete,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
  Req,
  UnauthorizedException,
  Put,
} from '@nestjs/common';
import { CompanyService } from './company.service';
import { PrismaService } from '@/prisma/prisma.service';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { UseAbility } from '../common/decorators/use-ability.decorator';
import { InvoiceApprovalMatrixDto } from './dto/invoice-approval-matrix.dto';
import { CreateCompanyDto } from './dto/create-company.dto';
import { checkCompanyAccess } from '@/common/utils/company-access.util';

@Controller('company')
@UseGuards(JwtAuthGuard)
export class CompanyController {
  constructor(
    private readonly companyService: CompanyService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @UseAbility('read', 'Company')
  async getCompanyDetails() {
    return this.companyService.getCompanyDetails();
  }

  @Get('invoice-approval-matrices')
  @UseAbility('read', 'InvoiceApprovalMatrix')
  async getInvoiceApprovalMatrices() {
    return this.companyService.getInvoiceApprovalMatrices();
  }

  @Post('invoice-approval-matrices')
  @UseAbility('manage', 'InvoiceApprovalMatrix')
  async createInvoiceApprovalMatrix(
    @Body() matrixDto: InvoiceApprovalMatrixDto,
  ) {
    return this.companyService.createInvoiceApprovalMatrix(matrixDto);
  }

  @Post()
  @UseAbility('manage', 'Company')
  async createCompany(@Body() createCompanyDto: CreateCompanyDto) {
    return this.companyService.createCompany(createCompanyDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseAbility('manage', 'Company')
  async deleteCompany(@Param('id') id: string, @Req() request: any) {
    await checkCompanyAccess(request, +id, this.prisma);
    return this.companyService.deleteCompany(+id);
  }

  @Post(':id/addresses')
  @HttpCode(HttpStatus.CREATED)
  @UseAbility('manage', 'Company')
  async addAddress(
    @Param('id') id: string,
    @Body() data: { address: string },
    @Req() request: any,
  ) {
    await checkCompanyAccess(request, +id, this.prisma);
    return this.companyService.addAddress(+id, data.address);
  }

  @Delete(':id/addresses/:addressId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseAbility('manage', 'Company')
  async removeAddress(
    @Param('id') id: string,
    @Param('addressId') addressId: string,
    @Req() request: any,
  ) {
    await checkCompanyAccess(request, +id, this.prisma);
    return this.companyService.removeAddress(+id, +addressId);
  }

  @Post(':id/invoice-approval-matrices')
  @HttpCode(HttpStatus.CREATED)
  @UseAbility('manage', 'InvoiceApprovalMatrix')
  async createInvoiceApprovalMatrixForCompany(
    @Param('id') id: string,
    @Body() matrixDto: InvoiceApprovalMatrixDto,
    @Req() request: any,
  ) {
    await checkCompanyAccess(request, +id, this.prisma);
    matrixDto.companyId = +id;
    return this.companyService.createInvoiceApprovalMatrix(matrixDto);
  }

  @Delete(':id/invoice-approval-matrices/:matrixId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseAbility('manage', 'InvoiceApprovalMatrix')
  async deleteInvoiceApprovalMatrix(
    @Param('id') id: string,
    @Param('matrixId') matrixId: string,
    @Req() request: any,
  ) {
    await checkCompanyAccess(request, +id, this.prisma);
    return this.companyService.deleteInvoiceApprovalMatrix(+id, +matrixId);
  }

  @Put(':id/invoice-approval-matrices/:matrixId')
  @UseAbility('manage', 'InvoiceApprovalMatrix')
  async updateInvoiceApprovalMatrix(
    @Param('id') id: string,
    @Param('matrixId') matrixId: string,
    @Body() matrixDto: InvoiceApprovalMatrixDto,
    @Req() request: any,
  ) {
    await checkCompanyAccess(request, +id, this.prisma);
    matrixDto.companyId = +id;
    return this.companyService.updateInvoiceApprovalMatrix(
      +matrixId,
      matrixDto,
    );
  }
}
