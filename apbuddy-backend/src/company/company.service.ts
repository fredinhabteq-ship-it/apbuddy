import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InvoiceApprovalMatrixDto } from './dto/invoice-approval-matrix.dto';
import { CreateCompanyDto } from './dto/create-company.dto';
import { SftpProvisioningService } from '@/sftp/sftp-provisioning.service';
import { Storage } from '@google-cloud/storage';
import { UserRole } from '@/generated/prisma';

@Injectable()
export class CompanyService {
  private readonly storage = new Storage();
  constructor(
    private prisma: PrismaService,
    private ftp: SftpProvisioningService,
  ) {}

  async getCompanyDetails() {
    const companies = await this.prisma.company.findMany({
      include: {
        organization: true,
        invoiceApprovalMatrices: {
          include: {
            entries: { include: { approver: { include: { user: true } } } },
          },
        },
        addresses: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
      where: {
        deletedAt: null,
      },
    });

    // Transform the response to format addresses properly
    return companies.map((company) => ({
      ...company,
      addresses: company.addresses.map((addr) => addr.address),
      approvalMatrices: company.invoiceApprovalMatrices.map((matrix) => ({
        id: matrix.id,
        companyId: matrix.companyId,
        name: matrix.name,
        isDefault: matrix.isDefault,
        mode: matrix.mode,
        entries: matrix.entries.map((e) => ({
          userId: e.userId,
          clearance: e.clearance,
          sequenceOrder: e.sequenceOrder,
          user: {
            name: e.approver.user.name,
            email: e.approver.user.email,
          },
        })),
      })),
    }));
  }

  async getInvoiceApprovalMatrices() {
    return this.prisma.invoiceApprovalMatrix.findMany({
      include: {
        company: true,
        entries: { include: { approver: { include: { user: true } } } },
      },
    });
  }

  async createInvoiceApprovalMatrix(matrixDto: InvoiceApprovalMatrixDto) {
    const company = await this.prisma.company.findUnique({
      where: { id: matrixDto.companyId },
    });
    if (!company) {
      throw new NotFoundException(`Company #${matrixDto.companyId} not found`);
    }

    return this.prisma.invoiceApprovalMatrix.create({
      data: {
        companyId: matrixDto.companyId,
        name: matrixDto.name,
        isDefault: matrixDto.isDefault ?? true,
        mode: matrixDto.mode,
      },
      include: {
        entries: { include: { approver: { include: { user: true } } } },
      },
    });
  }

  async deleteInvoiceApprovalMatrix(companyId: number, matrixId: number) {
    const matrix = await this.prisma.invoiceApprovalMatrix.findFirst({
      where: {
        id: matrixId,
        companyId: companyId,
      },
    });

    if (!matrix) {
      throw new NotFoundException(
        `Matrix #${matrixId} not found for company #${companyId}`,
      );
    }

    return this.prisma.invoiceApprovalMatrix.delete({
      where: { id: matrixId },
    });
  }

  async updateInvoiceApprovalMatrix(
    matrixId: number,
    matrixDto: InvoiceApprovalMatrixDto,
  ) {
    const existingMatrix = await this.prisma.invoiceApprovalMatrix.findFirst({
      where: { id: matrixId, companyId: matrixDto.companyId },
    });
    if (!existingMatrix) {
      throw new NotFoundException(
        `Matrix #${matrixId} not found for company #${matrixDto.companyId}`,
      );
    }

    return this.prisma.invoiceApprovalMatrix.update({
      where: { id: matrixId },
      data: {
        name: matrixDto.name,
        isDefault: matrixDto.isDefault,
        mode: matrixDto.mode,
      },
      include: {
        entries: { include: { approver: { include: { user: true } } } },
      },
    });
  }

  async createCompany(createCompanyDto: CreateCompanyDto) {
    const data: any = {
      name: createCompanyDto.name,
      addresses: {
        create: createCompanyDto.addresses.map((address) => ({ address })),
      },
      // Matching type for invoice matching (1-way, 2-way, 3-way)
      matchingType: createCompanyDto.matchingType || undefined,
    };

    if (typeof createCompanyDto.organizationId === 'number') {
      data.organizationId = createCompanyDto.organizationId;
    }

    // Create the company with the provided data
    const company = await this.prisma.company.create({
      data,
      include: {
        addresses: true,
        organization: true,
      },
    });

    const updateData: any = {};

    if (createCompanyDto.isOrganization) {
      updateData.organizationId = company.id;
    }

    // Provision FTP for the new company, returning the secret name
    // this is the password stored in GCP Secret Manager for the company
    const { secretName } = await this.ftp.provision(company.id);
    updateData.ftpSecretName = secretName;

    // Update and return the company with the secret name
    return await this.prisma.company.update({
      where: { id: company.id },
      data: updateData,
      include: {
        addresses: true,
        organization: true,
      },
    });
  }

  async deleteCompany(id: number) {
    try {
      // First delete related addresses
      await this.prisma.companyAddress.deleteMany({
        where: { companyId: id },
      });

      const deletedCompany = await this.prisma.company.delete({
        where: { id },
        include: {
          addresses: true,
        },
      });

      // Delete FTP user, storage files, and secret
      await this.ftp.remove(deletedCompany.id);

      return deletedCompany;
    } catch (error) {
      if (error.code === 'P2025') {
        throw new NotFoundException(`Company #${id} not found`);
      }
      throw new BadRequestException(
        'Cannot delete company. It may have related records.',
      );
    }
  }

  async addAddress(companyId: number, address: string) {
    try {
      if (!address) {
        throw new BadRequestException('Address is required');
      }

      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
      });

      if (!company) {
        throw new NotFoundException(`Company #${companyId} not found`);
      }

      const result = await this.prisma.companyAddress.create({
        data: {
          address: address.trim(),
          companyId,
        },
        include: {
          company: true,
        },
      });

      return result;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      console.error('Address creation error:', error);
      throw new BadRequestException('Failed to add address');
    }
  }

  async removeAddress(companyId: number, addressId: number) {
    try {
      const address = await this.prisma.companyAddress.findFirst({
        where: {
          id: addressId,
          companyId: companyId,
        },
      });

      if (!address) {
        throw new NotFoundException(
          `Address #${addressId} not found for company #${companyId}`,
        );
      }

      return await this.prisma.companyAddress.delete({
        where: { id: addressId },
      });
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw new BadRequestException('Failed to remove address');
    }
  }

  /**
   * Return list of email addresses to notify when a duplicate invoice is detected.
   * Role defaults to APSupervisor if not configured in CompanyConfig.
   */
  async getDuplicateInvoiceNotifyEmails(companyId: number): Promise<string[]> {
    const row = await this.prisma.companyConfig.findFirst({
      where: { companyId, key: 'NOTIFY_ROLE_ON_DUPLICATE_INVOICE' },
      select: { value: true },
    });
    const role = (row?.value as UserRole) || UserRole.APSupervisor;
    const users = await this.prisma.companyUser.findMany({
      where: { companyId, role },
      include: { user: { select: { email: true } } },
    });
    return users.map((u) => u.user?.email).filter((e): e is string => !!e);
  }
}
