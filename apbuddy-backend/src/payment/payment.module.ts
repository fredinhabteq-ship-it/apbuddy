import { Module } from '@nestjs/common';
import { PrismaModule } from '@/prisma/prisma.module';
import { PaymentMatrixService } from './payment-matrix.service';
import { PaymentMatrixController } from './payment-matrix.controller';
import { PaymentService } from './payment.service';
import { PaymentController } from './payment.controller';

@Module({
  imports: [PrismaModule],
  controllers: [PaymentMatrixController, PaymentController],
  providers: [PaymentMatrixService, PaymentService],
  exports: [],
})
export class PaymentModule {}
