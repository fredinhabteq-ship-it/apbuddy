import { Controller, Post, Param, Body, UseGuards } from '@nestjs/common';
import { DomainEventBus } from '@/common/events/domain-event.bus';
import { JwtAuthGuard } from '@/auth/jwt-auth.guard';
import { UseAbility } from '@/common/decorators/use-ability.decorator';

@Controller('invoices/:invoiceId/approvals')
@UseGuards(JwtAuthGuard)
export class ApprovalController {
  constructor(private readonly eventBus: DomainEventBus) {}

  /**
   * Endpoint for approvers to submit their approval decision.
   * Emits a domain event that signals the Temporal workflow.
   */
  @Post(':approverId/respond')
  @UseAbility('manage', 'Invoice')
  async respond(
    @Param('invoiceId') invoiceIdParam: string,
    @Param('approverId') approverIdParam: string,
    @Body('approved') approved: boolean,
  ) {
    const invoiceId = Number(invoiceIdParam);
    const approverId = Number(approverIdParam);
    this.eventBus.emit('approvalSubmitted', { invoiceId, approverId, approved });
    return { status: 'submitted' };
  }
}