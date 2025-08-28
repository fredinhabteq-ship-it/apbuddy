import { Injectable, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { ReviewInvoiceDto } from './dto/review-invoice.dto';
import { EmailsService } from '@/emails/emails.service';
import { CompanyService } from '@/company/company.service';
import { InvoiceReviewService } from './invoice-review.service';
import { InvoiceCancellationService } from './invoice-cancellation.service';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailsService: EmailsService,
    private readonly companyService: CompanyService,
    private readonly reviewService: InvoiceReviewService,
    private readonly cancellationService: InvoiceCancellationService,
  ) {}

  /** Fetch invoice with items and PDF URL */
  async getInvoice(id: number) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        items: true,
        document: true,
        vendor: { select: { id: true, name: true } },
        purchaseOrderLinks: {
          include: {
            purchaseOrder: { select: { purchaseOrderNumber: true } },
          },
        },
      },
    });
    if (!invoice) {
      throw new NotFoundException(`Invoice ${id} not found`);
    }
    const pdfUrl = invoice.document?.filePath.replace(
      /^gs:\/\//,
      'https://storage.googleapis.com/',
    );
    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate?.toISOString(),
      purchaseOrderNumber: invoice.purchaseOrderNumber,
      purchaseOrderNumbers: invoice.purchaseOrderLinks.map(
        (l) => l.purchaseOrder.purchaseOrderNumber,
      ),
      tax: invoice.tax,
      lineItems: invoice.items.map((it) => ({
        sku: it.productCode,
        description: it.description,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        unitOfMeasure: it.unitOfMeasure,
      })),
      totalAmount: invoice.totalAmount,
      vendorId: invoice.vendorId,
      vendorName: invoice.vendor.name,
      pdfUrl,
      needsReview: invoice.needsReview,
    };
  }

  /** Persist manual review changes, clear needsReview */
  async reviewInvoice(id: number, dto: ReviewInvoiceDto) {
    return this.reviewService.reviewInvoice(id, dto);
  }

  /** Approve invoice: update status and create Approval record */
  async approveInvoice(id: number, approverId?: number) {
    const existing = await this.prisma.invoice.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Invoice ${id} not found`);
    try {
      await this.prisma.$transaction(async (prisma) => {
        await prisma.invoice.update({
          where: { id },
          data: {
            needsReview: false,
            status: 'Approved',
          },
        });
        await prisma.invoiceApproval.create({
          data: {
            invoiceId: id,
            approverId: approverId || null,
            status: 'Approved',
            approvedAt: new Date(),
          },
        });
      });
    } catch (err) {
      throw new InternalServerErrorException('Failed to approve invoice');
    }
    return { success: true };
  }
  /**
   * Cancel invoice: emit domain events to trigger cancellation in workflows
   */
  async cancelInvoice(id: number) {
    return this.cancellationService.cancelInvoice(id);
  }

  /**
   * Return the latest match report for an invoice, including per-line details.
   */
  async getMatchReport(invoiceId: number) {
    const report = await (this.prisma as any).matchReport.findFirst({
      where: { invoiceId },
      orderBy: { createdAt: 'desc' },
      include: {
        lines: {
          include: {
            invoiceItem: true,
            poItem: {
              include: { purchaseOrder: true },
            },
            rfItem: true,
          },
        },
      },
    });

    if (!report) {
      throw new NotFoundException(
        `No match report found for invoice ${invoiceId}`,
      );
    }

    // Shape for API response
    return {
      id: report.id,
      createdAt: report.createdAt,
      updatedAt: report.updatedAt,
      matchType: report.matchType,
      matchScore: report.matchScore,
      matchingEngineVersion: report.matchingEngineVersion,
      lineLevelToleranceUsed: report.lineLevelToleranceUsed,
      lines: report.lines.map((l: any) => ({
        invoiceItemId: l.invoiceItemId,
        invoiceDescription: l.invoiceItem.description,
        poItemId: l.poItemId,
        rfItemId: l.rfItemId,
        matchMethod: l.matchMethod,
        matchScore: l.matchScore,
        priceDelta: l.priceDelta,
        qtyDelta: l.qtyDelta,
        purchaseOrderNumber: l.poItem?.purchaseOrder?.purchaseOrderNumber,
        status: l.status,
        matchType: l.matchType,
        matchingEngineVersion: l.matchingEngineVersion,
        lineLevelToleranceUsed: l.lineLevelToleranceUsed,
        createdAt: l.createdAt,
        updatedAt: l.updatedAt,
      })),
    };
  }
  /** List invoices optionally filtered by review status */
  async listInvoices(needsReview?: boolean) {
    const where: any = {};
    if (needsReview !== undefined) where.needsReview = needsReview;
    const invoices = await this.prisma.invoice.findMany({
      where,
      select: {
        id: true,
        invoiceNumber: true,
        invoiceDate: true,
        vendor: { select: { name: true } },
        totalAmount: true,
        needsReview: true,
        purchaseOrderLinks: {
          include: {
            purchaseOrder: { select: { purchaseOrderNumber: true } },
          },
        },
      },
      orderBy: { invoiceDate: 'desc' },
    });
    return invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      invoiceDate: inv.invoiceDate?.toISOString(),
      vendorName: inv.vendor.name,
      totalAmount: inv.totalAmount,
      needsReview: inv.needsReview,
      purchaseOrderNumbers: inv.purchaseOrderLinks.map(
        (l) => l.purchaseOrder.purchaseOrderNumber,
      ),
    }));
  }

  /** Throw if an invoice already exists with the same company, vendor and number */
  async assertNotDuplicate(
    companyId: number,
    vendorId: number,
    invoiceNumber: string,
  ) {
    const existing = await this.prisma.invoice.findFirst({
      where: { companyId, vendorId, invoiceNumber },
      select: { id: true },
    });
    if (existing) {
      const recipients =
        await this.companyService.getDuplicateInvoiceNotifyEmails(companyId);
      const vendor = await this.prisma.vendor.findUnique({
        where: { id: vendorId },
        select: { name: true },
      });
      const subject = 'Duplicate invoice rejected';
      const text = `Invoice ${invoiceNumber} for vendor ${vendor?.name ?? vendorId} was rejected as a duplicate.`;
      await Promise.all(
        recipients.map((email) =>
          this.emailsService.sendMail(email, subject, text),
        ),
      );
      throw new Error(`Duplicate invoice detected: ${invoiceNumber}`);
    }
  }
}
