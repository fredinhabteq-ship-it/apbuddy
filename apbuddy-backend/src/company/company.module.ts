import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { CompanyController } from './company.controller';
import { CompanyService } from './company.service';
import { CompanyConfigController } from './company-config.controller';
import { CompanyConfigService } from './company-config.service';
import { PrismaModule } from '@/prisma/prisma.module';
import { SftpProvisioningService } from '@/sftp/sftp-provisioning.service';

@Module({
  imports: [PrismaModule, HttpModule],
  controllers: [CompanyController, CompanyConfigController],
  providers: [CompanyService, CompanyConfigService, SftpProvisioningService],
  exports: [CompanyService, CompanyConfigService],
})
export class CompanyModule {}
