import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { APP_GUARD } from '@nestjs/core';
import { AccessGuard } from '../common/guards/access.guard';
import { JwtStrategy } from './jwt.strategy';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailsModule } from '../emails/emails.module';
import { PrismaService } from '../prisma/prisma.service';
import { CompanyGuard } from '../common/guards/company.guard';
import { AbilityFactory } from '@/casl/ability.factory';
import { OutboxService } from '@/common/events/outbox.service';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { TwoFactorService } from './two-factor.service';

/**
 * The `AuthModule` is a feature module in the application that handles
 * authentication-related functionality. It provides the necessary services,
 * controllers, and guards to manage user authentication and authorization.
 *
 * @module AuthModule
 *
 * @description
 * - `AuthController`: Handles incoming HTTP requests related to authentication.
 * - `AuthService`: Provides business logic for authentication operations.
 * - `APP_GUARD`: Registers a global guard (`AccessGuard`) to enforce ability-based access control.
 * - Exports `AuthService` to make it available for use in other modules.
 */
@Module({
  imports: [
    PrismaModule,
    ConfigModule,
    EmailsModule,
    JwtModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET') || '',
        signOptions: { expiresIn: '1d' },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    PrismaService,
    AbilityFactory,
    OutboxService,
    DomainEventBus,
    TwoFactorService,
    {
      provide: APP_GUARD,
      useClass: AccessGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CompanyGuard,
    },
  ],
  exports: [AuthService, TwoFactorService],
})
export class AuthModule {}
