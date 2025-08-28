import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { CompanyConfigService } from '@/company/company-config.service';

@Injectable()
export class InvoiceToleranceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cfg: CompanyConfigService,
  ) {}

  /**
   * Applies the vendor-specific tolerance rules and flags invoice.needsReview
   * accordingly. No-op if purchase order not found.
   */
  async apply(
    companyId: number,
    vendorId: number,
    invoiceId: number,
  ): Promise<void> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { items: true },
    });
    if (!invoice) return;

    const poNumber = invoice.purchaseOrderNumber;
    if (!poNumber) {
      await this.prisma.invoice.update({
        where: { id: invoiceId },
        data: { needsReview: true },
      });
      return;
    }

    const po = await this.prisma.purchaseOrder.findFirst({
      where: { companyId, vendorId, purchaseOrderNumber: poNumber },
      include: { items: true },
    });
    if (!po) {
      await this.prisma.invoice.update({
        where: { id: invoiceId },
        data: { needsReview: true },
      });
      return;
    }

    const poTotal = Number(po.totalAmount);
    const invTotal = Number(invoice.totalAmount);
    const diff = Math.abs(poTotal - invTotal);
    const thresholds = await this.cfg.getThresholds(companyId);

    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
    });
    if (!vendor) return;

    const vendorAllowed =
      vendor.toleranceType === 'PERCENTAGE'
        ? (vendor.toleranceValue / 100) * poTotal
        : vendor.toleranceValue;

    const allowedDiff = Math.max(
      vendorAllowed,
      (thresholds.invoiceTotalTolerancePct / 100) * poTotal,
    );

    let linesOk = true;
    if (invoice.items.length === po.items.length) {
      for (let i = 0; i < invoice.items.length; i++) {
        const invLine = invoice.items[i];
        const poLine = po.items[i];
        const invTotalLine =
          Number(invLine.unitPrice) * Number(invLine.quantity);
        const poTotalLine = Number(poLine.unitPrice) * Number(poLine.quantity);
        const diffLine = Math.abs(invTotalLine - poTotalLine);
        const allowedLine =
          (thresholds.lineTotalTolerancePct / 100) * poTotalLine;
        if (diffLine > allowedLine) {
          linesOk = false;
          break;
        }
      }
    } else {
      linesOk = false;
    }

    let dateOk = true;
    if (
      thresholds.dateToleranceDays > 0 &&
      invoice.invoiceDate &&
      po.purchaseOrderDate
    ) {
      const msPerDay = 24 * 60 * 60 * 1000;
      const diffDays = Math.abs(
        (new Date(invoice.invoiceDate).getTime() -
          new Date(po.purchaseOrderDate).getTime()) /
          msPerDay,
      );
      dateOk = diffDays <= thresholds.dateToleranceDays;
    }

    const needsReview = !(linesOk && diff <= allowedDiff && dateOk);
    await this.prisma.invoice.update({
      where: { id: invoiceId },
      data: { needsReview },
    });
  }
}
