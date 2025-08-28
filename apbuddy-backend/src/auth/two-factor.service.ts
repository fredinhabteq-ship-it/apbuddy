import { Injectable, UnauthorizedException } from '@nestjs/common';
import { authenticator } from 'otplib';
import { PrismaService } from '@/prisma/prisma.service';

@Injectable()
export class TwoFactorService {
  constructor(private readonly prisma: PrismaService) {}

  async generateSecret(userId: number) {
    const secret = authenticator.generateSecret();
    await this.prisma.user.update({ where: { id: userId }, data: { totpSecret: secret } });
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');
    const otpauth = authenticator.keyuri(user.email, 'APBuddy', secret);
    return { secret, otpauth };
  }

  async enable(userId: number, token: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.totpSecret) throw new UnauthorizedException('TOTP secret missing');
    const valid = authenticator.verify({ token, secret: user.totpSecret });
    if (!valid) return false;
    await this.prisma.user.update({ where: { id: userId }, data: { twoFactorEnabled: true } });
    return true;
  }

  async verify(userId: number, token: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.totpSecret) return false;
    return authenticator.verify({ token, secret: user.totpSecret });
  }
}
