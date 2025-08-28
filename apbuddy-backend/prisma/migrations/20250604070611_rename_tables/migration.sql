/*
  Warnings:

  - You are about to drop the `Approval` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PaymentMatrixApprover` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `VendorMatrixApprover` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE `Approval` DROP FOREIGN KEY `Approval_approverId_fkey`;

-- DropForeignKey
ALTER TABLE `Approval` DROP FOREIGN KEY `Approval_invoiceId_fkey`;

-- DropForeignKey
ALTER TABLE `PaymentMatrixApprover` DROP FOREIGN KEY `PaymentMatrixApprover_companyId_userId_fkey`;

-- DropForeignKey
ALTER TABLE `PaymentMatrixApprover` DROP FOREIGN KEY `PaymentMatrixApprover_matrixId_fkey`;

-- DropForeignKey
ALTER TABLE `VendorMatrixApprover` DROP FOREIGN KEY `VendorMatrixApprover_companyId_userId_fkey`;

-- DropForeignKey
ALTER TABLE `VendorMatrixApprover` DROP FOREIGN KEY `VendorMatrixApprover_matrixId_fkey`;

-- DropTable
DROP TABLE `Approval`;

-- DropTable
DROP TABLE `PaymentMatrixApprover`;

-- DropTable
DROP TABLE `VendorMatrixApprover`;

-- CreateTable
CREATE TABLE `InvoiceApproval` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoiceId` INTEGER NOT NULL,
    `approverId` INTEGER NULL,
    `status` ENUM('Pending', 'Approved', 'Rejected') NOT NULL,
    `approvedAt` DATETIME(3) NULL,
    `sequenceOrder` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaymentMatrixEntry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `matrixId` INTEGER NOT NULL,
    `companyId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `clearance` DECIMAL(15, 2) NOT NULL,
    `sequenceOrder` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `PaymentMatrixEntry_matrixId_idx`(`matrixId`),
    INDEX `PaymentMatrixEntry_companyId_userId_idx`(`companyId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VendorMatrixEntry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `matrixId` INTEGER NOT NULL,
    `companyId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VendorMatrixEntry_matrixId_idx`(`matrixId`),
    INDEX `VendorMatrixEntry_companyId_userId_idx`(`companyId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `InvoiceApproval` ADD CONSTRAINT `InvoiceApproval_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceApproval` ADD CONSTRAINT `InvoiceApproval_approverId_fkey` FOREIGN KEY (`approverId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentMatrixEntry` ADD CONSTRAINT `PaymentMatrixEntry_matrixId_fkey` FOREIGN KEY (`matrixId`) REFERENCES `PaymentMatrix`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentMatrixEntry` ADD CONSTRAINT `PaymentMatrixEntry_companyId_userId_fkey` FOREIGN KEY (`companyId`, `userId`) REFERENCES `CompanyUser`(`companyId`, `userId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VendorMatrixEntry` ADD CONSTRAINT `VendorMatrixEntry_matrixId_fkey` FOREIGN KEY (`matrixId`) REFERENCES `VendorMatrix`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VendorMatrixEntry` ADD CONSTRAINT `VendorMatrixEntry_companyId_userId_fkey` FOREIGN KEY (`companyId`, `userId`) REFERENCES `CompanyUser`(`companyId`, `userId`) ON DELETE RESTRICT ON UPDATE CASCADE;
