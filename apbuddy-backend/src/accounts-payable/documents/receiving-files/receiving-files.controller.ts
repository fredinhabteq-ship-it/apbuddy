import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ReceivingFilesService } from './receiving-files.service';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { UseAbility } from '@/common/decorators/use-ability.decorator';

@Controller('receiving-files')
@UseGuards(JwtAuthGuard)
export class ReceivingFilesController {
  constructor(private readonly svc: ReceivingFilesService) {}

  @Get()
  @UseAbility('read', 'ReceivingFile')
  async list(@Query('companyId') companyId?: string): Promise<any> {
    return this.svc.list(companyId ? Number(companyId) : undefined);
  }

  @Get(':id')
  @UseAbility('read', 'ReceivingFile')
  async get(@Param('id') id: string): Promise<any> {
    return this.svc.get(Number(id));
  }
}
