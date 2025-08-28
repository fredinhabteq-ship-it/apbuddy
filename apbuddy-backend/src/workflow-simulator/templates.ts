import { Prisma } from '@/generated/prisma/client';

export const templates = {
  company: (
    overrides: Partial<Prisma.CompanyUncheckedCreateInput> = {},
  ): Prisma.CompanyUncheckedCreateInput => ({
    name: `TestCo ${Date.now()}`,
    ftpUsername: `ftp${Date.now()}`,
    ftpSecretName: `secret${Date.now()}`,
    country: 'USA',
    administrativeArea: 'CA',
    locality: 'Test City',
    postalCode: '90000',
    ...overrides,
  }),
  user: (
    overrides: Partial<Prisma.UserCreateInput> = {},
  ): Prisma.UserCreateInput => ({
    email: `user${Date.now()}@example.com`,
    name: `User ${Date.now()}`,
    ...overrides,
  }),
  vendor: (
    companyId: number,
    overrides: Partial<Prisma.VendorUncheckedCreateInput> = {},
  ): Prisma.VendorUncheckedCreateInput => ({
    companyId,
    name: `Vendor ${Date.now()}`,
    email: `vendor${Date.now()}@mail.com`,
    status: 'Pending',
    toleranceType: 'PERCENTAGE',
    toleranceValue: 2,
    paymentTerms: 'Net 30',
    ...overrides,
  }),
  purchaseOrder: (
    companyId: number,
    vendorId: number,
    overrides: Partial<Prisma.PurchaseOrderUncheckedCreateInput> = {},
  ): Prisma.PurchaseOrderUncheckedCreateInput => ({
    purchaseOrderNumber: `PO-${Date.now()}`,
    companyId,
    vendorId,
    totalAmount: 100,
    status: 'Pending',
    ...overrides,
  }),
  invoice: (
    companyId: number,
    vendorId: number,
    overrides: Partial<Prisma.InvoiceUncheckedCreateInput> = {},
  ): Prisma.InvoiceUncheckedCreateInput => ({
    invoiceNumber: `INV-${Date.now()}`,
    companyId,
    vendorId,
    totalAmount: 100,
    paymentTerms: 'Net 30',
    dueDate: new Date(),
    status: 'Pending',
    fraudFlagged: false,
    ...overrides,
  }),
  receivingFile: (
    companyId: number,
    vendorId: number,
    poNum: string,
    overrides: Partial<Prisma.ReceivingFileUncheckedCreateInput> = {},
  ): Prisma.ReceivingFileUncheckedCreateInput => ({
    companyId,
    vendorId,
    purchaseOrderNumber: poNum,
    status: 'Pending',
    ...overrides,
  }),
};
