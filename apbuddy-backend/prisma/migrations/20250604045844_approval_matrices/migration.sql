/*
  Warnings:

  - You are about to drop the column `clearanceLimit` on the `PaymentMatrixApprover` table. All the data in the column will be lost.
  - You are about to drop the column `email` on the `PaymentMatrixApprover` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `PaymentMatrixApprover` table. All the data in the column will be lost.
  - You are about to drop the `ApprovalMatrix` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ApprovalMatrixEntry` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `clearance` to the `PaymentMatrixApprover` table without a default value. This is not possible if the table is not empty.
  - Added the required column `companyId` to the `PaymentMatrixApprover` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userId` to the `PaymentMatrixApprover` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `ApprovalMatrix` DROP FOREIGN KEY `ApprovalMatrix_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `ApprovalMatrixEntry` DROP FOREIGN KEY `ApprovalMatrixEntry_companyId_userId_fkey`;

-- DropForeignKey
ALTER TABLE `ApprovalMatrixEntry` DROP FOREIGN KEY `ApprovalMatrixEntry_matrixId_fkey`;

-- AlterTable
ALTER TABLE `PaymentMatrixApprover` DROP COLUMN `clearanceLimit`,
    DROP COLUMN `email`,
    DROP COLUMN `name`,
    ADD COLUMN `clearance` DECIMAL(15, 2) NOT NULL,
    ADD COLUMN `companyId` INTEGER NOT NULL,
    ADD COLUMN `userId` INTEGER NOT NULL,
    MODIFY `sequenceOrder` INTEGER NULL;

-- DropTable
DROP TABLE `ApprovalMatrix`;

-- DropTable
DROP TABLE `ApprovalMatrixEntry`;

-- CreateTable
CREATE TABLE `InvoiceApprovalMatrix` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `companyId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `isDefault` BOOLEAN NOT NULL DEFAULT true,
    `mode` ENUM('SEQUENTIAL', 'PARALLEL') NOT NULL DEFAULT 'SEQUENTIAL',

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InvoiceApprovalMatrixEntry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `matrixId` INTEGER NOT NULL,
    `companyId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `clearance` DECIMAL(15, 2) NOT NULL,
    `sequenceOrder` INTEGER NULL,

    INDEX `InvoiceApprovalMatrixEntry_matrixId_idx`(`matrixId`),
    INDEX `InvoiceApprovalMatrixEntry_companyId_userId_idx`(`companyId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VendorMatrix` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `companyId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VendorMatrix_companyId_idx`(`companyId`),
    UNIQUE INDEX `VendorMatrix_companyId_isDefault_key`(`companyId`, `isDefault`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VendorMatrixApprover` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `matrixId` INTEGER NOT NULL,
    `companyId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VendorMatrixApprover_matrixId_idx`(`matrixId`),
    INDEX `VendorMatrixApprover_companyId_userId_idx`(`companyId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VendorApproval` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `vendorId` INTEGER NOT NULL,
    `approverId` INTEGER NOT NULL,
    `status` ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
    `approvedAt` DATETIME(3) NULL,
    `comment` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VendorApproval_vendorId_idx`(`vendorId`),
    INDEX `VendorApproval_approverId_idx`(`approverId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `PaymentMatrixApprover_companyId_userId_idx` ON `PaymentMatrixApprover`(`companyId`, `userId`);

-- AddForeignKey
ALTER TABLE `InvoiceApprovalMatrix` ADD CONSTRAINT `InvoiceApprovalMatrix_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceApprovalMatrixEntry` ADD CONSTRAINT `InvoiceApprovalMatrixEntry_matrixId_fkey` FOREIGN KEY (`matrixId`) REFERENCES `InvoiceApprovalMatrix`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceApprovalMatrixEntry` ADD CONSTRAINT `InvoiceApprovalMatrixEntry_companyId_userId_fkey` FOREIGN KEY (`companyId`, `userId`) REFERENCES `CompanyUser`(`companyId`, `userId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentMatrixApprover` ADD CONSTRAINT `PaymentMatrixApprover_companyId_userId_fkey` FOREIGN KEY (`companyId`, `userId`) REFERENCES `CompanyUser`(`companyId`, `userId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VendorMatrix` ADD CONSTRAINT `VendorMatrix_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VendorMatrixApprover` ADD CONSTRAINT `VendorMatrixApprover_matrixId_fkey` FOREIGN KEY (`matrixId`) REFERENCES `VendorMatrix`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VendorMatrixApprover` ADD CONSTRAINT `VendorMatrixApprover_companyId_userId_fkey` FOREIGN KEY (`companyId`, `userId`) REFERENCES `CompanyUser`(`companyId`, `userId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VendorApproval` ADD CONSTRAINT `VendorApproval_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `Vendor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VendorApproval` ADD CONSTRAINT `VendorApproval_approverId_fkey` FOREIGN KEY (`approverId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
