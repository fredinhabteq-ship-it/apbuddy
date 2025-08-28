import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { PurchaseOrdersService } from './purchase-orders.service';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { UseAbility } from '@/common/decorators/use-ability.decorator';

@Controller('purchase-orders')
@UseGuards(JwtAuthGuard)
export class PurchaseOrdersController {
  constructor(private readonly svc: PurchaseOrdersService) {}

  @Get()
  @UseAbility('read', 'PurchaseOrder')
  async list(@Query('companyId') companyId?: string): Promise<any> {
    return this.svc.list(companyId ? Number(companyId) : undefined);
  }

  @Get(':id')
  @UseAbility('read', 'PurchaseOrder')
  async get(@Param('id') id: string): Promise<any> {
    return this.svc.get(Number(id));
  }
}
