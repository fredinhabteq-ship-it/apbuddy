import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { UseAbility } from '@/common/decorators/use-ability.decorator';
import { PaymentMatrixService } from './payment-matrix.service';
import { CreatePaymentMatrixDto } from './dto/create-payment-matrix.dto';

@Controller('payment-matrix')
@UseGuards(JwtAuthGuard)
export class PaymentMatrixController {
  constructor(private readonly service: PaymentMatrixService) {}

  @Get(':companyId')
  @UseAbility('manage', 'PaymentMatrix')
  findAll(@Param('companyId', ParseIntPipe) companyId: number) {
    return this.service.findAll(companyId);
  }

  @Post(':companyId')
  @UseAbility('manage', 'PaymentMatrix')
  create(
    @Param('companyId', ParseIntPipe) companyId: number,
    @Body() dto: CreatePaymentMatrixDto,
  ) {
    return this.service.create(companyId, dto);
  }
}
