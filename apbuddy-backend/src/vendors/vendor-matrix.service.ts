import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { CreateVendorMatrixDto } from './dto/create-vendor-matrix.dto';

@Injectable()
export class VendorMatrixService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(companyId: number) {
    return this.prisma.vendorMatrix.findMany({
      where: { companyId },
      include: { approvers: true },
    });
  }

  async create(companyId: number, dto: CreateVendorMatrixDto) {
    if (dto.approvers?.some((a) => a.companyId !== companyId)) {
      throw new BadRequestException('Approver belongs to a different company');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.vendorMatrix.updateMany({
          where: { companyId },
          data: { isDefault: false },
        });
      }

      const matrix = await tx.vendorMatrix.create({
        data: { companyId, name: dto.name, isDefault: dto.isDefault },
      });

      if (dto.approvers?.length) {
        await tx.vendorMatrixEntry.createMany({
          data: dto.approvers.map((a) => ({
            matrixId: matrix.id,
            companyId: a.companyId,
            userId: a.userId,
          })),
        });
      }

      return matrix;
    });
  }

  async update(
    matrixId: number,
    companyId: number,
    dto: CreateVendorMatrixDto,
  ) {
    if (dto.approvers?.some((a) => a.companyId !== companyId)) {
      throw new BadRequestException('Approver belongs to a different company');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.vendorMatrixEntry.deleteMany({
        where: { matrixId },
      });

      if (dto.isDefault) {
        await tx.vendorMatrix.updateMany({
          where: { companyId, NOT: { id: matrixId } },
          data: { isDefault: false },
        });
      }

      const matrix = await tx.vendorMatrix.update({
        where: { id: matrixId, companyId },
        data: { name: dto.name, isDefault: dto.isDefault },
      });

      if (dto.approvers?.length) {
        await tx.vendorMatrixEntry.createMany({
          data: dto.approvers.map((a) => ({
            matrixId,
            companyId: a.companyId,
            userId: a.userId,
          })),
        });
      }

      return matrix;
    });
  }

  async remove(matrixId: number, companyId: number) {
    return this.prisma.vendorMatrix.delete({
      where: { id: matrixId, companyId },
    });
  }
}
