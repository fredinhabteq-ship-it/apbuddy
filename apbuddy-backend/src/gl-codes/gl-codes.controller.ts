import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Query,
  Body,
  Param,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { GlCodesService } from './gl-codes.service';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { UseAbility } from '@/common/decorators/use-ability.decorator';
import { CreateGlCodeDto } from './dto/create-gl-code.dto';
import { UpdateGlCodeDto } from './dto/update-gl-code.dto';

@Controller('gl-codes')
@UseGuards(JwtAuthGuard)
export class GlCodesController {
  constructor(private readonly glCodesService: GlCodesService) {}

  @Get()
  @UseAbility('read', 'GlCode')
  async getGlCodes(@Query('company') companyId: string) {
    return this.glCodesService.findByCompany(+companyId);
  }

  @Post()
  @UseAbility('manage', 'GlCode')
  async createGlCode(@Body() data: CreateGlCodeDto) {
    return this.glCodesService.create(data);
  }

  @Patch(':id')
  @UseAbility('manage', 'GlCode')
  async updateGlCode(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateGlCodeDto,
  ) {
    return this.glCodesService.update(id, data);
  }

  @Delete(':id')
  @UseAbility('manage', 'GlCode')
  async deleteGlCode(@Param('id', ParseIntPipe) id: number) {
    return this.glCodesService.delete(id);
  }
}
