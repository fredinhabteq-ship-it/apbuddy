import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { PaymentMatrix } from '@/generated/prisma/client';
import { CreatePaymentMatrixDto } from './dto/create-payment-matrix.dto';

@Injectable()
export class PaymentMatrixService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(companyId: number): Promise<PaymentMatrix[]> {
    return this.prisma.paymentMatrix.findMany({
      where: { companyId },
      include: { approvers: true },
    });
  }

  async create(
    companyId: number,
    dto: CreatePaymentMatrixDto,
  ): Promise<PaymentMatrix> {
    const matrix = await this.prisma.paymentMatrix.create({
      data: { companyId, name: dto.name, isDefault: dto.isDefault },
    });
    return matrix;
  }

  // TODO: implement update, delete, approver CRUD
}
