import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Req,
  UseGuards,
  HttpCode,
  Query,
  Sse,
  MessageEvent,
} from '@nestjs/common';
import { InvoicesService } from '@/accounts-payable/documents/invoices/invoices.service';
import { ReviewInvoiceDto } from '@/accounts-payable/documents/invoices/dto/review-invoice.dto';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { UseAbility } from '@/common/decorators/use-ability.decorator';
import { InvoiceStreamService } from '@/accounts-payable/documents/invoices/invoice-stream.service';
import { Observable } from 'rxjs';

@UseGuards(JwtAuthGuard)
@Controller('invoices')
export class InvoicesController {
  constructor(
    private readonly invoicesService: InvoicesService,
    private readonly invoiceStreamService: InvoiceStreamService,
  ) {}

  /** List invoices, optionally filtering by manual-review flag */
  @Get()
  @UseAbility('read', 'Invoice')
  async listInvoices(@Query('needsReview') needsReview?: string) {
    const flag = needsReview === undefined ? undefined : needsReview === 'true';
    const invoices = await this.invoicesService.listInvoices(flag);
    // Explicitly expose linked purchase orders in the response
    return invoices.map((inv) => ({
      ...inv,
      purchaseOrderNumbers: inv.purchaseOrderNumbers,
    }));
  }

  /** Fetch invoice for review */
  @Get(':id')
  @UseAbility('read', 'Invoice')
  async getInvoice(@Param('id') id: string) {
    const invoice = await this.invoicesService.getInvoice(Number(id));
    return { ...invoice, purchaseOrderNumbers: invoice.purchaseOrderNumbers };
  }

  /**
   * Detailed match report for UI to display which lines matched.
   */
  @Get(':id/match-report')
  @UseAbility('read', 'Invoice')
  async getMatchReport(@Param('id') id: string) {
    return this.invoicesService.getMatchReport(Number(id));
  }
  /**
   * SSE endpoint that streams invoice events on review/approve.
   */
  @Sse(':id/stream')
  @UseAbility('read', 'Invoice')
  streamInvoice(@Param('id') id: string): Observable<MessageEvent> {
    return this.invoiceStreamService.getStream(Number(id));
  }

  /** Submit manual review */
  @UseGuards(JwtAuthGuard)
  @Post(':id/review')
  @HttpCode(200)
  @UseAbility('manage', 'Invoice')
  async reviewInvoice(@Param('id') id: string, @Body() dto: ReviewInvoiceDto) {
    const invoiceId = Number(id);
    const result = await this.invoicesService.reviewInvoice(invoiceId, dto);
    // Emit review event
    this.invoiceStreamService.pushEvent(invoiceId, { type: 'review', invoiceId, timestamp: new Date().toISOString() });
    return result;
  }

  /** Approve invoice */
  @UseGuards(JwtAuthGuard)
  @Post(':id/approve')
  @HttpCode(200)
  @UseAbility('manage', 'Invoice')
  async approveInvoice(@Param('id') id: string, @Req() req: any) {
    const invoiceId = Number(id);
    const userId = req.user?.userId;
    const result = await this.invoicesService.approveInvoice(invoiceId, userId);
    // Emit approve event
    this.invoiceStreamService.pushEvent(invoiceId, { type: 'approve', invoiceId, timestamp: new Date().toISOString() });
    return result;
  }
  /**
   * Cancel invoice: emit cancellation events to matching and approval workflows
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/cancel')
  @HttpCode(200)
  @UseAbility('manage', 'Invoice')
  async cancelInvoice(@Param('id') id: string) {
    const invoiceId = Number(id);
    const result = await this.invoicesService.cancelInvoice(invoiceId);
    this.invoiceStreamService.pushEvent(invoiceId, { type: 'cancel', invoiceId, timestamp: new Date().toISOString() });
    return result;
  }
}
