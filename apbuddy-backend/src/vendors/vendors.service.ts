import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Prisma } from '@/generated/prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { PrismaService } from '@/prisma/prisma.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { CompanyConfigService } from '@/company/company-config.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class VendorsService {
  private readonly logger = new Logger(VendorsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: DomainEventBus,
    private readonly jwt: JwtService,
    private readonly config: CompanyConfigService,
    private readonly configService: ConfigService = new ConfigService(),
  ) {}



  async create(createVendorDto: CreateVendorDto) {
    const defaults = await this.config.getVendorDefaults(
      createVendorDto.companyId,
    );
    return this.prisma.vendor.create({
      data: {
        ...(defaults as Prisma.VendorUncheckedCreateInput),
        ...(createVendorDto as Prisma.VendorUncheckedCreateInput),
      },
    });
  }

  async findAll(companyId: number) {
    return this.prisma.vendor.findMany({ where: { companyId } });
  }

  async findOne(id: number) {
    return this.prisma.vendor.findUnique({ where: { id } });
  }

  async update(id: number, companyId: number, updateVendorDto: UpdateVendorDto) {
    const before = await this.prisma.vendor.findUnique({
      where: { id, companyId },
      select: { status: true },
    });

    const vendor = await this.prisma.vendor.update({
      where: { id, companyId },
      data: updateVendorDto as Prisma.VendorUncheckedUpdateInput,
    });

    if (before && updateVendorDto.status && updateVendorDto.status !== before.status) {
      if (updateVendorDto.status === 'Approved') {
        this.eventBus.emit('vendorApproved', { companyId, vendorId: id });
      } else if (updateVendorDto.status === 'Disabled') {
        this.eventBus.emit('vendorDenied', { companyId, vendorId: id });
      }
    }

    return vendor;
  }

  async remove(id: number, companyId: number) {
    return this.prisma.vendor.delete({ where: { id, companyId } });
  }

  async listPendingApprovals(approverId: number) {
    return this.prisma.vendorApproval.findMany({
      where: { approverId, status: 'Pending' },
      include: { vendor: true },
    });
  }

  async approveVendor(companyId: number, vendorId: number, userId: number) {
    this.eventBus.emit('vendorApprovalSubmitted', {
      vendorId,
      approverId: userId,
      approved: true,
    });
  }

  async denyVendor(companyId: number, vendorId: number, userId: number) {
    this.eventBus.emit('vendorApprovalSubmitted', {
      vendorId,
      approverId: userId,
      approved: false,
    });
  }

  async createInviteToken(
    vendorId: number,
    companyId: number,
  ): Promise<string> {
    const ttlStr = await this.config.get(companyId, 'INVITE_TOKEN_TTL_HOURS');
    const ttl = Number(
      ttlStr ?? this.configService.get<number>('INVITE_TOKEN_TTL_HOURS', 48),
    );
    const jti = crypto.randomBytes(16).toString('hex');
    const token = this.jwt.sign({ vid: vendorId, jti }, { expiresIn: `${ttl}h` });
    const tokenHash = await bcrypt.hash(token, 10);
    const expiresAt = new Date(Date.now() + ttl * 60 * 60 * 1000);
    await this.prisma.vendorInviteToken.create({
      data: { vendorId, tokenHash, expiresAt },
    });
    return token;
  }

  async submitProfile(
    vendorId: number,
    data: {
      token: string;
      name: string;
      email?: string;
      country?: string;
      administrativeArea?: string;
      locality?: string;
      postalCode?: string;
      paymentMethod: 'Ach' | 'Check';
    },
  ) {
    const record = await this.prisma.vendorInviteToken.findFirst({
      where: {
        vendorId,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) throw new NotFoundException('Invite not found');
    const valid = await bcrypt.compare(data.token, record.tokenHash);
    if (!valid) throw new NotFoundException('Invite invalid');
    this.jwt.verify(data.token);

    await this.prisma.vendorInviteToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    const status = data.paymentMethod === 'Ach' ? 'AwaitingBank' : 'InReview';

    const vendor = await this.prisma.vendor.update({
      where: { id: vendorId },
      data: {
        name: data.name,
        email: data.email,
        country: data.country,
        administrativeArea: data.administrativeArea,
        locality: data.locality,
        postalCode: data.postalCode,
        status,
      },
    });

    if (data.email) {
      let user = await this.prisma.user.findUnique({
        where: { email: data.email },
      });
      if (!user) {
        user = await this.prisma.user.create({
          data: { email: data.email, name: data.name },
        });
      }
      const exists = await this.prisma.companyUser.findUnique({
        where: {
          userId_companyId: { userId: user.id, companyId: vendor.companyId },
        },
      });
      if (!exists) {
        await this.prisma.companyUser.create({
          data: {
            userId: user.id,
            companyId: vendor.companyId,
            role: 'Vendor',
          },
        });
      }
    }

    this.eventBus.emit('vendorSelfSubmittedProfile', {
      companyId: vendor.companyId,
      vendorId,
    });
  }
}
