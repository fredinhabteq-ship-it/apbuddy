import {
  Controller,
  Post,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { UseAbility } from '@/common/decorators/use-ability.decorator';
import { PaymentService } from './payment.service';

/**
 * Handles payment initiation and export endpoints.
 */
@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post(':companyId/initiate')
  @UseAbility('manage', 'Payment')
  async initiate(
    @Param('companyId', ParseIntPipe) companyId: number,
    @Body() body: { invoiceIds: number[] },
  ) {
    return this.paymentService.initiatePayments(companyId, body.invoiceIds);
  }
}
