import { PrismaService } from '@/prisma/prisma.service';
import { UserRole } from '@/generated/prisma/client';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { writeFileSync } from 'fs';

// Instantiate our custom service instead of PrismaClient
const config = new ConfigService();
const prisma = new PrismaService(config);
const logger = new Logger('Seed');

async function main() {
  const hashedPassword = await bcrypt.hash('password123', 10);

  // --- Companies ---
  const companies = await Promise.all(
    Array.from({ length: 5 }).map((_, i) =>
      prisma.company.create({
        data: {
          name: `Company ${i + 1}`,
          ftpUsername: `ftpuser${i + 1}`,
          ftpSecretName: `sftp-${i + 1}`,
          country: 'USA',
          administrativeArea: 'CA',
          locality: 'City ' + (i + 1),
          postalCode: '9000' + i,
          createdAt: new Date(),
          updatedAt: new Date(),
          addresses: {
            create: [
              {
                address: `${123 + i} Main St, City ${i + 1}, CA 9000${i}`,
              },
              {
                address: `${456 + i} Market St, City ${i + 1}, CA 9000${i}`,
              },
            ],
          },
        },
        include: {
          addresses: true,
        },
      }),
    ),
  );

    // --- System Operator ---
  const systemOperator = await prisma.user.upsert({
    where: { email: 'system@apbuddy' },
    update: {},
    create: {
      email: 'system@apbuddy',
      name: 'System Operator',
      passwordHash: hashedPassword,
      companies: {
        create: {
          companyId: companies[0].id,
          role: UserRole.SystemOperator,
        },
      },
    },
  });
  logger.log(`System operator ID: ${systemOperator.id}`);
  writeFileSync('.system-operator-id', String(systemOperator.id));

  // --- Users ---
  const users = await Promise.all([
    prisma.user.create({
      data: {
        email: 'apstaff@example.com',
        name: 'AP Staff User',
        passwordHash: hashedPassword,
        companies: {
          create: {
            companyId: 1, // Replace with your company ID
            role: UserRole.APStaff,
          },
        },
      },
    }),
    prisma.user.create({
      data: {
        email: 'supervisor@example.com',
        name: 'Supervisor User',
        passwordHash: hashedPassword,
        companies: {
          create: {
            companyId: 1,
            role: UserRole.CompanyAdmin,
          },
        },
      },
    }),
    prisma.user.create({
      data: {
        email: 'approver@example.com',
        name: 'Approver User',
        passwordHash: hashedPassword,
        companies: {
          create: {
            companyId: 1,
            role: UserRole.InvoiceApprover,
          },
        },
      },
    }),
    ...Array.from({ length: 5 }).map((_, i) =>
      prisma.user.create({
        data: {
          name: `User ${i + 1}`,
          email: `user${i + 1}@example.com`,
          passwordHash: hashedPassword,
          createdAt: new Date(),
        },
      }),
    ),
  ]);

  // --- User Companies ---
  await Promise.all(
    users.map((user, i) =>
      prisma.companyUser.upsert({
        where: {
          userId_companyId: {
            userId: user.id,
            companyId: companies[i % companies.length].id,
          },
        },
        update: {}, // Do nothing if the record already exists
        create: {
          userId: user.id,
          companyId: companies[i % companies.length].id,
          role: i % 2 === 0 ? 'APStaff' : 'InvoiceApprover',
        },
      }),
    ),
  );

  // --- Vendors ---
  const vendors = await Promise.all(
    Array.from({ length: 5 }).map((_, i) =>
      prisma.vendor.create({
        data: {
          companyId: companies[i % companies.length].id,
          name: `Vendor ${i + 1}`,
          email: `vendor${i + 1}@mail.com`,
          status: 'Pending',
          toleranceType: 'PERCENTAGE',
          toleranceValue: 2,
          priceToleranceTiers: '0-1000:5,1000-10000:3,10000-:1',
          country: 'USA',
          administrativeArea: 'TX',
          locality: 'Dallas',
          postalCode: '75001',
          paymentTerms: 'Net 30',
          createdAt: new Date(),
        },
      }),
    ),
  );

  // --- ACH Details ---
  await Promise.all(
    users.map((user) =>
      prisma.achDetail.create({
        data: {
          routingNumber: Buffer.from('110000000'),
          accountNumber: Buffer.from('000123456789'),
          verified: true,
          approvedById: user.id,
          vendorId: vendors[Math.floor(Math.random() * vendors.length)].id,
        },
      }),
    ),
  );

  // --- GL Codes ---
  await Promise.all(
    companies.map((company, i) =>
      prisma.glCode.create({
        data: {
          companyId: company.id,
          code: `GL-${i + 1}`,
          description: `GL Code ${i + 1}`,
        },
      }),
    ),
  );

  // --- Documents ---
  const documents = await Promise.all(
    Array.from({ length: 5 }).map((_, i) =>
      prisma.document.create({
        data: {
          companyId: companies[i % companies.length].id,
          vendorId: vendors[i % vendors.length].id,
          filePath: `gs://bucket/documents/file-${i + 1}.pdf`,
          fileMimeType: 'application/pdf',
          fileType: 'invoice',
        },
      }),
    ),
  );

  // --- Fraud Sources ---
  await Promise.all(
    Array.from({ length: 5 }).map((_, i) =>
      prisma.fraudSource.create({
        data: {
          emailAddress: `fraud${i}@mail.com`,
          ipAddress: `192.168.0.${i + 1}`,
          vendorName: `Suspicious Vendor ${i + 1}`,
          notes: 'Suspicious behavior observed',
          flaggedAt: new Date(),
        },
      }),
    ),
  );

  // --- Purchase Orders ---
  const purchaseOrders = await Promise.all(
    Array.from({ length: 5 }).map((_, i) =>
      prisma.purchaseOrder.create({
        data: {
          purchaseOrderNumber: `PO-${1000 + i}`,
          companyId: companies[i % companies.length].id,
          vendorId: vendors[i % vendors.length].id,
          documentId: documents[i].id,
          totalAmount: 500 * (i + 1),
          status: 'Pending',
          createdAt: new Date(),
        },
      }),
    ),
  );

  // --- Receiving Receipts ---
  await Promise.all(
    purchaseOrders.map((po, i) =>
      prisma.receivingFile.create({
        data: {
          companyId: po.companyId,
          vendorId: po.vendorId,
          status: 'Pending',
          purchaseOrderNumber: po.purchaseOrderNumber,
          documentId: documents[i % documents.length].id,
          createdAt: new Date(),
        },
      }),
    ),
  );

  // --- Invoices ---
  const invoices = await Promise.all(
    Array.from({ length: 5 }).map((_, i) =>
      prisma.invoice.create({
        data: {
          vendorId: vendors[i % vendors.length].id,
          companyId: companies[i % companies.length].id,
          documentId: documents[i % documents.length].id,
          invoiceNumber: `INV-${i + 1}`,
          purchaseOrderNumber:
            purchaseOrders[i % purchaseOrders.length].purchaseOrderNumber,
          totalAmount: 500 * (i + 1),
          dueDate: new Date(),
          paymentTerms: 'Net 30',
          status: 'Pending',
          fraudFlagged: false,
          createdAt: new Date(),
        },
      }),
    ),
  );

  // --- Invoice Line Items ---
  await Promise.all(
    invoices.flatMap((invoice) => [
      prisma.invoiceItem.create({
        data: {
          invoiceId: invoice.id,
          description: 'Item A',
          quantity: 5,
          unitPrice: 100,
          amount: 500,
        },
      }),
      prisma.invoiceItem.create({
        data: {
          invoiceId: invoice.id,
          description: 'Item B',
          quantity: 2,
          unitPrice: 250,
          amount: 500,
        },
      }),
    ]),
  );

  // --- Approvals ---
  await Promise.all(
    invoices.map((invoice, i) =>
      prisma.invoiceApproval.create({
        data: {
          invoiceId: invoice.id,
          approverId: users[i % users.length].id,
          status: 'Pending',
          sequenceOrder: 1,
          approvedAt: null,
        },
      }),
    ),
  );

  // --- Approval Matrices ---
  // --- Approval Matrices ---
  await Promise.all(
    companies.map((company) =>
      prisma.invoiceApprovalMatrix.create({
        data: {
          companyId: company.id,
          name: 'Default Approval Matrix',
          isDefault: true,
          mode: 'SEQUENTIAL',
        },
      }),
    ),
  );

  // --- Vendor Matrices ---
  await Promise.all(
    companies.map((company) =>
      prisma.vendorMatrix.create({
        data: {
          companyId: company.id,
          name: 'Default Vendor Matrix',
          isDefault: true,
        },
      }),
    ),
  );
  // Default matching thresholds removed to restore original schema

  // Note: PushMapping and PullMapping models were removed during refactor.
  logger.log('✅ Seed completed with full dataset (file configuration models removed).');
  logger.debug({ users });
}

main()
  .catch((e) => {
    logger.error('❌ Seed error:', e as Error);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
