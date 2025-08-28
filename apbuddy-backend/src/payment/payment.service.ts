import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';

@Injectable()
export class PaymentService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Initiate payment approvals and payment records for given invoice IDs.
   * @param companyId The company context
   * @param invoiceIds Array of invoice IDs to bundle into payments
   */
  async initiatePayments(
    companyId: number,
    invoiceIds: number[],
  ): Promise<void> {
    // TODO: Fetch invoices, group by vendor, create PaymentApprovals, Payments, etc.
  }
}
