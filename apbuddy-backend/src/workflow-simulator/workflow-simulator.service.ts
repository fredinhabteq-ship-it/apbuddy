import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { templates } from './templates';
import { UserRole } from '@/generated/prisma/client';
import { Connection, WorkflowClient } from '@temporalio/client';

@Injectable()
export class WorkflowSimulatorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly temporalConn: Connection,
  ) {}

  private get temporal() {
    return new WorkflowClient({
      connection: this.temporalConn,
      namespace: process.env.TEMPORAL_NAMESPACE || 'default',
    });
  }

  async createCompany(overrides = {}) {
    return this.prisma.company.create({ data: templates.company(overrides) });
  }

  async createUser(companyId: number, role: UserRole, overrides = {}) {
    const user = await this.prisma.user.create({
      data: templates.user(overrides),
    });
    await this.prisma.companyUser.create({
      data: { userId: user.id, companyId, role },
    });
    return user;
  }

  async createVendor(companyId: number, overrides = {}) {
    return this.prisma.vendor.create({
      data: templates.vendor(companyId, overrides),
    });
  }

  async createPurchaseOrder(companyId: number, vendorId: number, overrides = {}) {
    const doc = await this.prisma.document.create({
      data: {
        companyId,
        vendorId,
        filePath: `po-${Date.now()}.pdf`,
        fileType: 'purchase_order',
        fileMimeType: 'application/pdf',
      },
    });
    return this.prisma.purchaseOrder.create({
      data: {
        ...templates.purchaseOrder(companyId, vendorId, overrides),
        documentId: doc.id,
      },
    });
  }

  async createInvoice(companyId: number, vendorId: number, overrides = {}) {
    const doc = await this.prisma.document.create({
      data: {
        companyId,
        vendorId,
        filePath: `inv-${Date.now()}.pdf`,
        fileType: 'invoice',
        fileMimeType: 'application/pdf',
      },
    });
    return this.prisma.invoice.create({
      data: {
        ...templates.invoice(companyId, vendorId, overrides),
        documentId: doc.id,
      },
    });
  }

  async createReceivingFile(
    companyId: number,
    vendorId: number,
    poNum: string,
    overrides = {},
  ) {
    const doc = await this.prisma.document.create({
      data: {
        companyId,
        vendorId,
        filePath: `rf-${Date.now()}.pdf`,
        fileType: 'receiving_file',
        fileMimeType: 'application/pdf',
      },
    });
    return this.prisma.receivingFile.create({
      data: {
        ...templates.receivingFile(companyId, vendorId, poNum, overrides),
        documentId: doc.id,
      },
    });
  }

  async startInvoiceMatching(
    invoiceId: number,
    companyId: number,
    matchingLevel: 1 | 2 | 3,
    poNumbers: string[] = [],
  ) {
    await this.temporal.signalWithStart('InvoiceMatchingWorkflow', {
      taskQueue: 'invoice-matching',
      workflowId: `invoice-${invoiceId}`,
      args: [],
      signal: 'invoiceCreated',
      signalArgs: [
        { invoiceId, companyId, matchingLevel, purchaseOrderNumbers: poNumbers },
      ],
    });
  }

  async signalPurchaseOrderImported(invoiceId: number, poNum: string) {
    const handle = this.temporal.getHandle(`invoice-${invoiceId}`);
    await handle.signal('purchaseOrderImported', poNum);
  }

  async signalReceivingFileImported(invoiceId: number, receivingFileId: number) {
    const handle = this.temporal.getHandle(`invoice-${invoiceId}`);
    await handle.signal('receivingFileImported', receivingFileId);
  }

  async startApprovalWorkflow(companyId: number, invoiceId: number) {
    await this.temporal.signalWithStart('ApprovalWorkflow', {
      taskQueue: 'invoice-approval',
      workflowId: `invoice-${invoiceId}`,
      args: [],
      signal: 'startApproval',
      signalArgs: [{ companyId, invoiceId }],
    });
  }

  async signalApprovalResponse(
    invoiceId: number,
    approverId: number,
    approved: boolean,
  ) {
    const handle = this.temporal.getHandle(`invoice-${invoiceId}`);
    await handle.signal('approvalResponse', { approverId, approved });
  }

  async startVendorOnboarding(companyId: number, vendorId: number) {
    await this.temporal.signalWithStart('VendorOnboardingWorkflow', {
      taskQueue: 'vendor-onboarding',
      workflowId: `vendor-${companyId}-${vendorId}`,
      args: [],
      signal: 'vendorPending',
      signalArgs: [{ companyId, vendorId }],
    });
  }

  async signalVendorApproval(
    companyId: number,
    vendorId: number,
    approverId: number,
    approved: boolean,
  ) {
    const handle = this.temporal.getHandle(`vendor-${companyId}-${vendorId}`);
    await handle.signal('vendorApprovalSubmitted', { approverId, approved });
  }

  async demoInvoiceMatchingFlow() {
    const company = await this.createCompany();
    const vendor = await this.createVendor(company.id);
    const po = await this.createPurchaseOrder(company.id, vendor.id);
    const invoice = await this.createInvoice(company.id, vendor.id, {
      purchaseOrderNumber: po.purchaseOrderNumber,
    });
    await this.startInvoiceMatching(invoice.id, company.id, 2, [po.purchaseOrderNumber]);
    return { company, vendor, purchaseOrder: po, invoice };
  }

  async demoVendorOnboardingFlow() {
    const company = await this.createCompany();
    const vendor = await this.createVendor(company.id);
    await this.startVendorOnboarding(company.id, vendor.id);
    await this.signalVendorApproval(company.id, vendor.id, 1, true);
    return { company, vendor };
  }

  async demoInvoiceApprovalFlow() {
    const company = await this.createCompany();
    const vendor = await this.createVendor(company.id);
    const invoice = await this.createInvoice(company.id, vendor.id);
    await this.startApprovalWorkflow(company.id, invoice.id);
    await this.signalApprovalResponse(invoice.id, 1, true);
    return { company, vendor, invoice };
  }

  getReplContext() {
    return {
      prisma: this.prisma,
      createTestCompany: this.createCompany.bind(this),
      createTestUser: this.createUser.bind(this),
      createTestVendor: this.createVendor.bind(this),
      createTestPurchaseOrder: this.createPurchaseOrder.bind(this),
      createTestInvoice: this.createInvoice.bind(this),
      createReceivingFile: this.createReceivingFile.bind(this),
      startInvoiceMatching: this.startInvoiceMatching.bind(this),
      signalPurchaseOrderImported: this.signalPurchaseOrderImported.bind(this),
      signalReceivingFileImported: this.signalReceivingFileImported.bind(this),
      startApprovalWorkflow: this.startApprovalWorkflow.bind(this),
      signalApprovalResponse: this.signalApprovalResponse.bind(this),
      startVendorOnboarding: this.startVendorOnboarding.bind(this),
      signalVendorApproval: this.signalVendorApproval.bind(this),
      demoInvoiceMatchingFlow: this.demoInvoiceMatchingFlow.bind(this),
      demoVendorOnboardingFlow: this.demoVendorOnboardingFlow.bind(this),
      demoInvoiceApprovalFlow: this.demoInvoiceApprovalFlow.bind(this),
    };
  }
}
