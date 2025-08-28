import { Module } from '@nestjs/common';
import { GlCodesController } from './gl-codes.controller';
import { GlCodesService } from './gl-codes.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [GlCodesController],
  providers: [GlCodesService],
})
export class GlCodesModule {}
