import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGlCodeDto } from './dto/create-gl-code.dto';
import { UpdateGlCodeDto } from './dto/update-gl-code.dto';

@Injectable()
export class GlCodesService {
  constructor(private prisma: PrismaService) {}

  async findByCompany(companyId: number) {
    return this.prisma.glCode.findMany({
      where: { companyId },
    });
  }

  async create(data: CreateGlCodeDto) {
    return this.prisma.glCode.create({
      data,
    });
  }

  async update(id: number, data: UpdateGlCodeDto) {
    return this.prisma.glCode.update({
      where: { id },
      data,
    });
  }

  async delete(id: number) {
    return this.prisma.glCode.delete({
      where: { id },
    });
  }
}
