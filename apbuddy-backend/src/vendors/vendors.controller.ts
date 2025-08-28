import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
  HttpCode,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { VendorsService } from './vendors.service';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { VendorOnboardingDto } from './dto/vendor-onboarding.dto';
import { EmailsService } from '@/emails/emails.service';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { VendorApproverGuard } from '@/common/guards/vendor-approver.guard';
import { UseAbility } from '@/common/decorators/use-ability.decorator';
import { ConfigService } from '@nestjs/config';
import { checkCompanyAccess } from '@/common/utils/company-access.util';
import { PrismaService } from '@/prisma/prisma.service';

@Controller('vendors')
@UseGuards(JwtAuthGuard)
export class VendorsController {
  constructor(
    private readonly vendorsService: VendorsService,
    private readonly emailsService: EmailsService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  @UseAbility('manage', 'Vendor')
  async create(@Body() createVendorDto: CreateVendorDto, @Req() req: any) {
    await checkCompanyAccess(req, createVendorDto.companyId, this.prisma);
    return this.vendorsService.create(createVendorDto);
  }

  @Get()
  @UseAbility('read', 'Vendor')
  async findAll(@Query('companyId') companyId: string, @Req() req: any) {
    const id = Number(companyId);
    await checkCompanyAccess(req, id, this.prisma);
    return this.vendorsService.findAll(id);
  }

  /** Pending approvals for the authenticated user */
  @Get('approvals')
  @UseGuards(JwtAuthGuard, VendorApproverGuard)
  async listPendingApprovals(@Req() req: any) {
    const userId = req.user?.userId;
    return this.vendorsService.listPendingApprovals(userId);
  }

  @Get(':id')
  @UseAbility('read', 'Vendor')
  async findOne(@Param('id') id: string, @Req() req: any) {
    const vendor = await this.vendorsService.findOne(+id);
    if (!vendor) throw new NotFoundException('Vendor not found');
    await checkCompanyAccess(req, vendor.companyId, this.prisma);
    return vendor;
  }

  @Patch(':id')
  @UseAbility('manage', 'Vendor')
  async update(
    @Param('id') id: string,
    @Body() updateVendorDto: UpdateVendorDto,
    @Req() req: any,
  ) {
    const vendor = await this.vendorsService.findOne(+id);
    if (!vendor) throw new NotFoundException('Vendor not found');
    await checkCompanyAccess(req, vendor.companyId, this.prisma);
    return this.vendorsService.update(+id, vendor.companyId, updateVendorDto);
  }

  @Delete(':id')
  @UseAbility('manage', 'Vendor')
  async remove(@Param('id') id: string, @Req() req: any) {
    const vendor = await this.vendorsService.findOne(+id);
    if (!vendor) throw new NotFoundException('Vendor not found');
    await checkCompanyAccess(req, vendor.companyId, this.prisma);
    return this.vendorsService.remove(+id, vendor.companyId);
  }

  @Post(':id/invite')
  @UseAbility('manage', 'Vendor')
  async inviteVendor(@Param('id') id: string, @Req() req: any) {
    const vendor = await this.vendorsService.findOne(Number(id));
    if (!vendor) throw new NotFoundException('Vendor not found');
    await checkCompanyAccess(req, vendor.companyId, this.prisma);
    if (!vendor.email) {
      throw new BadRequestException('Vendor email not set');
    }
    const token = await this.vendorsService.createInviteToken(
      Number(id),
      vendor.companyId,
    );
    const base =
      this.config.get<string>('VENDOR_PORTAL_BASE_URL') ||
      'https://vendor-portal.apbuddy.com';
    const link = `${base}/onboarding?token=${token}&id=${id}`;
    if (vendor?.email) {
      await this.emailsService.sendMail(
        vendor.email,
        'Complete your vendor profile',
        `Click to finish onboarding: ${link}`,
      );
    }
    return { message: 'Invite sent' };
  }

  /** Approve vendor */
  @UseGuards(JwtAuthGuard, VendorApproverGuard)
  @Post(':id/approve')
  @HttpCode(200)
  @UseAbility('manage', 'Vendor')
  async approveVendor(@Param('id') id: string, @Req() req: any) {
    const vendorId = Number(id);
    const vendor = await this.vendorsService.findOne(vendorId);
    if (!vendor) throw new NotFoundException('Vendor not found');
    await checkCompanyAccess(req, vendor.companyId, this.prisma);
    const userId = req.user?.userId;
    const companyId = req.user?.companyId;
    return this.vendorsService.approveVendor(companyId, vendorId, userId);
  }

  /** Deny vendor */
  @UseGuards(JwtAuthGuard, VendorApproverGuard)
  @Post(':id/deny')
  @HttpCode(200)
  async denyVendor(@Param('id') id: string, @Req() req: any) {
    const vendorId = Number(id);
    const vendor = await this.vendorsService.findOne(vendorId);
    if (!vendor) throw new NotFoundException('Vendor not found');
    await checkCompanyAccess(req, vendor.companyId, this.prisma);
    const userId = req.user?.userId;
    const companyId = req.user?.companyId; // Assuming companyId is available on req.user
    return this.vendorsService.denyVendor(companyId, vendorId, userId);
  }

  @Post(':id/onboarding')
  @UseGuards()
  @HttpCode(200)
  async vendorOnboarding(
    @Param('id') id: string,
    @Body() dto: VendorOnboardingDto,
    @Req() req: any,
  ) {
    const vendorId = Number(id);
    const vendor = await this.vendorsService.findOne(vendorId);
    if (!vendor) throw new NotFoundException('Vendor not found');
    await checkCompanyAccess(req, vendor.companyId, this.prisma);
    await this.vendorsService.submitProfile(vendorId, dto);
    return { status: 'received' };
  }
}
