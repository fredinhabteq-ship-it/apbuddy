import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '@/prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserRole } from '@/generated/prisma/client';
import { SignInDto } from './dto/sign-in.dto';
import { User } from '@/generated/prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';
import { AbilityFactory } from '@/casl/ability.factory';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { EmailsService } from '@/emails/emails.service';
import { TwoFactorService } from './two-factor.service';

@Injectable()
export class AuthService {
  private readonly saltRounds: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly abilityFactory: AbilityFactory,
    private readonly eventBus: DomainEventBus,
    private readonly emailsService: EmailsService,
    private readonly twoFactorService: TwoFactorService,
  ) {
    this.saltRounds = parseInt(
      this.configService.get<string>('hashingSaltRounds') ?? '12',
    );
  }

  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { companies: true },
    });

    if (
      user &&
      user.passwordHash &&
      (await bcrypt.compare(password, user.passwordHash))
    ) {
      const roles = user.companies.map((companyUser) => companyUser.role);
      return { ...user, roles };
    }

    return null;
  }

  async login(user: any) {
    const payload = {
      sub: user.id,
      roles: user.roles,
      companies: user.companies.map((company: any) => ({
        id: company.id,
        name: company.name,
      })),
    };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  async signIn(signInDto: SignInDto): Promise<{
    accessToken: string;
    user: {
      id: number;
      email: string;
      roles: UserRole[];
      companies: { id: number; name: string; role: UserRole }[];
    };
    rules: any[];
  }> {
    const { email, password, twoFactorCode } = signInDto;

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        companies: {
          include: {
            company: true,
          },
        },
      },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.twoFactorEnabled) {
      const valid = await this.twoFactorService.verify(user.id, twoFactorCode ?? '');
      if (!valid) {
        throw new UnauthorizedException('Invalid two-factor code');
      }
    }

    const payload = {
      sub: user.id,
      email: user.email,
      roles: user.companies.map((cu) => cu.role),
      companies: user.companies.map((cu) => ({
        id: cu.companyId,
        name: cu.company.name,
        role: cu.role,
      })),
    };

    const accessToken = this.jwtService.sign(payload);
    const ability = this.abilityFactory.createForUser({ roles: payload.roles });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        roles: payload.roles,
        companies: payload.companies,
      },
      rules: ability.rules,
    };
  }

  async create(createUserDto: CreateUserDto) {
    const hashedPassword = await bcrypt.hash(
      createUserDto.password,
      this.saltRounds,
    );

    const user = await this.prisma.user.create({
      data: {
        email: createUserDto.email,
        name: createUserDto.name,
        passwordHash: hashedPassword,
        companies: {
          create: {
            companyId: createUserDto.companyId,
            role: createUserDto.role || UserRole.APStaff,
          },
        },
      },
      include: {
        companies: true,
      },
    });

    if ((createUserDto.role ?? UserRole.APStaff) === UserRole.APSupervisor) {
      this.eventBus.emit('apSupervisorAdded', {
        companyId: createUserDto.companyId,
        userId: user.id,
      });
    }

    return user;
  }

  async findAll(): Promise<User[]> {
    return this.prisma.user.findMany();
  }

  async findOne(id: number): Promise<User | null> {
    if (!id) {
      throw new Error(
        'The `id` argument is required and must be a valid number.',
      );
    }

    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async update(id: number, updateUserDto: UpdateUserDto): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { companies: true },
    });

    if (!user) {
      throw new NotFoundException(`User #${id} not found`);
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        name: updateUserDto.name,
        email: updateUserDto.email,
        updatedAt: new Date(),
      },
      include: { companies: true },
    });
  }

  async remove(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { companies: true },
    });

    if (!user) {
      throw new NotFoundException(`User #${id} not found`);
    }

    // Delete in transaction to ensure data consistency
    await this.prisma.$transaction([
      this.prisma.companyUser.deleteMany({
        where: { userId: id },
      }),
      this.prisma.user.delete({
        where: { id },
      }),
    ]);

    return {
      statusCode: 200,
      message: `User #${id} has been successfully deleted`,
    };
  }

  async getAssignableRoles() {
    return Object.values(UserRole).filter(
      (role) =>
        role !== (UserRole as any).SystemAdmin &&
        role !== (UserRole as any).SystemOperator,
    );
  }

  async generateTwoFactorSecret(userId: number) {
    return this.twoFactorService.generateSecret(userId);
  }

  async enableTwoFactor(userId: number, code: string) {
    const ok = await this.twoFactorService.enable(userId, code);
    if (!ok) throw new UnauthorizedException('Invalid two-factor code');
    return { enabled: true };
  }

  async requestPasswordReset(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new NotFoundException('User not found');

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: resetToken,
        passwordResetTokenExpiry: resetTokenExpiry,
      },
    });

    const baseUrl = this.configService.get<string>('APP_BASE_URL', '');
    const link = `${baseUrl}/reset-password?code=${resetToken}`;
    await this.emailsService.sendMail(
      user.email,
      'Password reset',
      `Use the following link to reset your password: ${link}`,
    );
    return { message: 'Password reset email sent' };
  }

  async resetPassword(code: string, newPassword: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        passwordResetToken: code,
        passwordResetTokenExpiry: { gt: new Date() },
      },
    });

    if (!user)
      throw new UnauthorizedException('Invalid or expired reset token');

    const hashedPassword = await bcrypt.hash(newPassword, this.saltRounds);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashedPassword,
        passwordResetToken: null,
        passwordResetTokenExpiry: null,
      },
    });

    return { message: 'Password updated successfully' };
  }

  async findByCompany(companyId: number) {
    return this.prisma.user.findMany({
      where: {
        companies: {
          some: { companyId },
        },
      },
      include: {
        companies: true,
      },
    });
  }
}
