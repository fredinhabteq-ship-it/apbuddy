import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

export const cookieExtractor = (req: Request): string | null => {
  return req?.cookies?.auth_token || null;
};

interface JwtPayload {
  sub: string;
  email: string;
}

/**
 * JwtStrategy is a custom implementation of the Passport JWT strategy.
 * It is used to validate and authenticate users based on a JWT token.
 *
 * @extends PassportStrategy
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  /**
   * Constructs a new instance of JwtStrategy.
   *
   * @param prisma - The PrismaService instance used to interact with the database.
   * @param configService - The ConfigService instance used to access application configuration.
   */
  constructor(
    private prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        cookieExtractor,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      secretOrKey: configService.get<string>('JWT_SECRET') || '',
    });
  }

  /**
   * Validates the JWT token payload and fetches the associated user from the database.
   *
   * @param payload - The decoded JWT payload containing user information.
   * @returns An object containing the user's id, email, and role if the user exists, or null if the user is not found.
   */
  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: parseInt(payload.sub) },
      include: {
        companies: {
          include: {
            company: true
          }
        }
      },
    });

    if (!user) return null;

    return {
      userId: user.id,
      email: user.email,
      roles: user.companies.map(cu => cu.role),
      companies: user.companies.map(cu => ({
        id: cu.companyId,
        role: cu.role,
        name: cu.company.name
      }))
    };
  }
}
