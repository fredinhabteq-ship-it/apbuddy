import { Test, TestingModule } from '@nestjs/testing';
import { InvoicesService } from './invoices.service';
import { PrismaService } from '@/prisma/prisma.service';
import { InvoiceReviewService } from './invoice-review.service';
import { InvoiceCancellationService } from './invoice-cancellation.service';
import { EmailsService } from '@/emails/emails.service';
import { CompanyService } from '@/company/company.service';

describe('InvoicesService', () => {
  let service: InvoicesService;

  let prismaStub: any;
  let emailsStub: any;
  let companyStub: any;
  let reviewStub: any;
  let cancelStub: any;

  beforeEach(async () => {
    // Stub PrismaService with necessary methods for cancelInvoice
    prismaStub = {
      invoice: { findUnique: jest.fn(), findFirst: jest.fn() },
      vendor: { findUnique: jest.fn() },
    };
    emailsStub = { sendMail: jest.fn() };
    companyStub = { getDuplicateInvoiceNotifyEmails: jest.fn() };
    reviewStub = { reviewInvoice: jest.fn() };
    cancelStub = { cancelInvoice: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        { provide: PrismaService, useValue: prismaStub },
        { provide: EmailsService, useValue: emailsStub },
        { provide: CompanyService, useValue: companyStub },
        { provide: InvoiceReviewService, useValue: reviewStub },
        { provide: InvoiceCancellationService, useValue: cancelStub },
      ],
    }).compile();

    service = module.get<InvoicesService>(InvoicesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('delegates review to service', async () => {
    reviewStub.reviewInvoice.mockResolvedValue({ success: true });
    const dto: any = { invoiceNumber: '1', invoiceDate: new Date().toISOString(), lineItems: [] };
    const res = await service.reviewInvoice(1, dto);
    expect(reviewStub.reviewInvoice).toHaveBeenCalledWith(1, dto);
    expect(res).toEqual({ success: true });
  });
  it('delegates cancellation to service', async () => {
    cancelStub.cancelInvoice.mockResolvedValue({ success: true });
    const result = await service.cancelInvoice(42);
    expect(cancelStub.cancelInvoice).toHaveBeenCalledWith(42);
    expect(result).toEqual({ success: true });
  });

  it('should send email when duplicate invoice detected', async () => {
    prismaStub.invoice.findFirst.mockResolvedValue({ id: 1 });
    companyStub.getDuplicateInvoiceNotifyEmails.mockResolvedValue([
      'sup1@example.com',
      'sup2@example.com',
    ]);
    prismaStub.vendor.findUnique.mockResolvedValue({ name: 'VendorX' });

    await expect(service.assertNotDuplicate(1, 2, 'INV-1')).rejects.toThrow(
      'Duplicate invoice detected: INV-1',
    );

    expect(companyStub.getDuplicateInvoiceNotifyEmails).toHaveBeenCalledWith(1);
    expect(emailsStub.sendMail).toHaveBeenCalledTimes(2);
    expect(emailsStub.sendMail).toHaveBeenCalledWith(
      'sup1@example.com',
      'Duplicate invoice rejected',
      expect.stringContaining('INV-1'),
    );
  });
});
