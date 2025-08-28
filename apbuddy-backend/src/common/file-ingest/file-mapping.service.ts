import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { FileType } from '@/core/file-type';

@Injectable()
export class FileMappingService {
  constructor(private prisma: PrismaService) {}

  async get(companyId: number, fileType: FileType) {
    return this.prisma.fileMapping.findUnique({
      where: { companyId_fileType: { companyId, fileType } },
    });
  }

  async upsert(
    companyId: number,
    fileType: FileType,
    mapping: Record<string, string>,
  ) {
    return this.prisma.fileMapping.upsert({
      where: { companyId_fileType: { companyId, fileType } },
      create: { companyId, fileType, mapping },
      update: { mapping },
    });
  }
}
