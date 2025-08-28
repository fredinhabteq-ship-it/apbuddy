/*
  Warnings:

  - You are about to drop the `Company` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `CompanyUser` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Document` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Invoice` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `InvoiceItem` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PurchaseOrder` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PurchaseOrderItem` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ReceivedFile` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ReceivedFileItem` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Role` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `User` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Vendor` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE `CompanyUser` DROP FOREIGN KEY `CompanyUser_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `CompanyUser` DROP FOREIGN KEY `CompanyUser_roleId_fkey`;

-- DropForeignKey
ALTER TABLE `CompanyUser` DROP FOREIGN KEY `CompanyUser_userId_fkey`;

-- DropForeignKey
ALTER TABLE `Document` DROP FOREIGN KEY `Document_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `Document` DROP FOREIGN KEY `Document_vendorId_fkey`;

-- DropForeignKey
ALTER TABLE `Invoice` DROP FOREIGN KEY `Invoice_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `Invoice` DROP FOREIGN KEY `Invoice_documentId_fkey`;

-- DropForeignKey
ALTER TABLE `Invoice` DROP FOREIGN KEY `Invoice_vendorId_fkey`;

-- DropForeignKey
ALTER TABLE `InvoiceItem` DROP FOREIGN KEY `InvoiceItem_invoiceId_fkey`;

-- DropForeignKey
ALTER TABLE `PurchaseOrder` DROP FOREIGN KEY `PurchaseOrder_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `PurchaseOrder` DROP FOREIGN KEY `PurchaseOrder_documentId_fkey`;

-- DropForeignKey
ALTER TABLE `PurchaseOrder` DROP FOREIGN KEY `PurchaseOrder_vendorId_fkey`;

-- DropForeignKey
ALTER TABLE `PurchaseOrderItem` DROP FOREIGN KEY `PurchaseOrderItem_purchaseOrderId_fkey`;

-- DropForeignKey
ALTER TABLE `ReceivedFile` DROP FOREIGN KEY `ReceivedFile_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `ReceivedFile` DROP FOREIGN KEY `ReceivedFile_documentId_fkey`;

-- DropForeignKey
ALTER TABLE `ReceivedFile` DROP FOREIGN KEY `ReceivedFile_vendorId_fkey`;

-- DropForeignKey
ALTER TABLE `ReceivedFileItem` DROP FOREIGN KEY `ReceivedFileItem_receivedFileId_fkey`;

-- DropForeignKey
ALTER TABLE `Vendor` DROP FOREIGN KEY `Vendor_companyId_fkey`;

-- DropTable
DROP TABLE `Company`;

-- DropTable
DROP TABLE `CompanyUser`;

-- DropTable
DROP TABLE `Document`;

-- DropTable
DROP TABLE `Invoice`;

-- DropTable
DROP TABLE `InvoiceItem`;

-- DropTable
DROP TABLE `PurchaseOrder`;

-- DropTable
DROP TABLE `PurchaseOrderItem`;

-- DropTable
DROP TABLE `ReceivedFile`;

-- DropTable
DROP TABLE `ReceivedFileItem`;

-- DropTable
DROP TABLE `Role`;

-- DropTable
DROP TABLE `User`;

-- DropTable
DROP TABLE `Vendor`;

-- CreateTable
CREATE TABLE `ach_details` (
    `id` VARCHAR(191) NOT NULL,
    `routing_number` LONGBLOB NOT NULL,
    `account_number` LONGBLOB NOT NULL,
    `verified` BOOLEAN NULL,
    `approved_by_id` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `approval_matrices` (
    `id` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NULL,
    `min_amount` DECIMAL(65, 30) NULL,
    `max_amount` DECIMAL(65, 30) NULL,
    `role_required` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `approvals` (
    `id` VARCHAR(191) NOT NULL,
    `invoice_id` VARCHAR(191) NULL,
    `approver_id` VARCHAR(191) NULL,
    `status` ENUM('pending', 'approved', 'rejected') NULL,
    `approved_at` DATETIME(3) NULL,
    `sequence_order` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `companies` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `parent_id` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `administrative_area` VARCHAR(191) NULL,
    `locality` VARCHAR(191) NULL,
    `postal_code` VARCHAR(191) NULL,
    `thoroughfare` VARCHAR(191) NULL,
    `premise` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NULL,
    `updated_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `documents` (
    `id` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NOT NULL,
    `vendor_id` VARCHAR(191) NOT NULL,
    `filePath` VARCHAR(191) NOT NULL,
    `fileType` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fraud_sources` (
    `id` VARCHAR(191) NOT NULL,
    `email_address` VARCHAR(191) NULL,
    `ip_address` VARCHAR(191) NULL,
    `vendor_name` VARCHAR(191) NULL,
    `notes` VARCHAR(191) NOT NULL,
    `flagged_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gl_codes` (
    `id` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NULL,
    `code` VARCHAR(191) NULL,
    `description` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_line_items` (
    `id` VARCHAR(191) NOT NULL,
    `invoice_id` VARCHAR(191) NULL,
    `description` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NULL,
    `unit_price` DECIMAL(65, 30) NULL,
    `total_price` DECIMAL(65, 30) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoices` (
    `id` VARCHAR(191) NOT NULL,
    `vendor_id` VARCHAR(191) NULL,
    `company_id` VARCHAR(191) NULL,
    `document_id` VARCHAR(191) NULL,
    `invoice_number` VARCHAR(191) NULL,
    `po_number` VARCHAR(191) NULL,
    `amount_total` DECIMAL(65, 30) NULL,
    `due_date` DATETIME(3) NULL,
    `discount_terms` VARCHAR(191) NULL,
    `status` ENUM('draft', 'pending', 'approved', 'disputed', 'rejected', 'potential_fraud', 'confirmed_fraud') NULL,
    `fraud_flag` BOOLEAN NULL,
    `storage_path` VARCHAR(191) NOT NULL,
    `doc_ai_output_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `purchase_orders` (
    `id` VARCHAR(191) NOT NULL,
    `po_number` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NULL,
    `vendor_id` VARCHAR(191) NULL,
    `document_id` VARCHAR(191) NULL,
    `total_amount` DECIMAL(65, 30) NULL,
    `status` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `receiving_receipts` (
    `id` VARCHAR(191) NOT NULL,
    `po_id` VARCHAR(191) NULL,
    `document_id` VARCHAR(191) NULL,
    `received_date` DATETIME(3) NULL,
    `items_received` LONGBLOB NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `routing_directory` (
    `id` VARCHAR(191) NOT NULL,
    `bank_name` VARCHAR(191) NULL,
    `routing_number` VARCHAR(191) NOT NULL,
    `swift_code` VARCHAR(191) NULL,
    `address` VARCHAR(191) NOT NULL,
    `phone_number` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NULL,

    UNIQUE INDEX `routing_directory_routing_number_key`(`routing_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_companies` (
    `user_id` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NOT NULL,
    `role` ENUM('AP_Staff', 'Supervisor', 'Approver') NOT NULL,

    PRIMARY KEY (`user_id`, `company_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `password_hash` VARCHAR(191) NOT NULL,
    `is_saas_admin` BOOLEAN NULL,
    `created_at` DATETIME(3) NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vendors` (
    `id` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `payment_method` ENUM('ACH', 'Check') NOT NULL,
    `ach_details_id` VARCHAR(191) NULL,
    `status` ENUM('pending', 'approved', 'rejected') NULL,
    `country` VARCHAR(191) NULL,
    `administrative_area` VARCHAR(191) NULL,
    `locality` VARCHAR(191) NULL,
    `postal_code` VARCHAR(191) NULL,
    `thoroughfare` VARCHAR(191) NULL,
    `premise` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ach_details` ADD CONSTRAINT `ach_details_approved_by_id_fkey` FOREIGN KEY (`approved_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `approval_matrices` ADD CONSTRAINT `approval_matrices_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `approvals` ADD CONSTRAINT `approvals_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `approvals` ADD CONSTRAINT `approvals_approver_id_fkey` FOREIGN KEY (`approver_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `companies` ADD CONSTRAINT `companies_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `companies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `documents_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `documents_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gl_codes` ADD CONSTRAINT `gl_codes_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_line_items` ADD CONSTRAINT `invoice_line_items_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_document_id_fkey` FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_document_id_fkey` FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receiving_receipts` ADD CONSTRAINT `receiving_receipts_po_id_fkey` FOREIGN KEY (`po_id`) REFERENCES `purchase_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receiving_receipts` ADD CONSTRAINT `receiving_receipts_document_id_fkey` FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_companies` ADD CONSTRAINT `user_companies_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_companies` ADD CONSTRAINT `user_companies_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vendors` ADD CONSTRAINT `vendors_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
