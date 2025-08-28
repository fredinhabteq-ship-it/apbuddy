/*
  Warnings:

  - You are about to drop the column `created_at` on the `Email` table. All the data in the column will be lost.
  - You are about to drop the column `error_msg` on the `Email` table. All the data in the column will be lost.
  - You are about to drop the column `gcs_path` on the `Email` table. All the data in the column will be lost.
  - You are about to drop the column `message_id` on the `Email` table. All the data in the column will be lost.
  - You are about to drop the column `publish_status` on the `Email` table. All the data in the column will be lost.
  - You are about to drop the column `received_at` on the `Email` table. All the data in the column will be lost.
  - You are about to drop the column `recipient_email` on the `Email` table. All the data in the column will be lost.
  - You are about to drop the column `sender_email` on the `Email` table. All the data in the column will be lost.
  - You are about to drop the column `to_email` on the `Email` table. All the data in the column will be lost.
  - You are about to drop the column `updated_at` on the `Email` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[messageId]` on the table `Email` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[companyId,erpId]` on the table `Vendor` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `gcsPath` to the `Email` table without a default value. This is not possible if the table is not empty.
  - Added the required column `messageId` to the `Email` table without a default value. This is not possible if the table is not empty.
  - Added the required column `receivedAt` to the `Email` table without a default value. This is not possible if the table is not empty.
  - Added the required column `recipientEmail` to the `Email` table without a default value. This is not possible if the table is not empty.
  - Added the required column `senderEmail` to the `Email` table without a default value. This is not possible if the table is not empty.
  - Added the required column `toEmail` to the `Email` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `Email` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX `Email_message_id_key` ON `Email`;

-- DropIndex
DROP INDEX `Email_publish_status_idx` ON `Email`;

-- DropIndex
DROP INDEX `Email_received_at_idx` ON `Email`;

-- DropIndex
DROP INDEX `Email_recipient_email_idx` ON `Email`;

-- DropIndex
DROP INDEX `Email_sender_email_idx` ON `Email`;

-- DropIndex
DROP INDEX `Email_to_email_idx` ON `Email`;

-- AlterTable
ALTER TABLE `Email` DROP COLUMN `created_at`,
    DROP COLUMN `error_msg`,
    DROP COLUMN `gcs_path`,
    DROP COLUMN `message_id`,
    DROP COLUMN `publish_status`,
    DROP COLUMN `received_at`,
    DROP COLUMN `recipient_email`,
    DROP COLUMN `sender_email`,
    DROP COLUMN `to_email`,
    DROP COLUMN `updated_at`,
    ADD COLUMN `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `errorMsg` VARCHAR(191) NULL,
    ADD COLUMN `gcsPath` VARCHAR(191) NOT NULL,
    ADD COLUMN `messageId` VARCHAR(191) NOT NULL,
    ADD COLUMN `publishStatus` ENUM('Pending', 'Uploaded', 'Published', 'Error') NOT NULL DEFAULT 'Pending',
    ADD COLUMN `receivedAt` DATETIME(3) NOT NULL,
    ADD COLUMN `recipientEmail` VARCHAR(191) NOT NULL,
    ADD COLUMN `senderEmail` VARCHAR(191) NOT NULL,
    ADD COLUMN `toEmail` VARCHAR(191) NOT NULL,
    ADD COLUMN `updatedAt` DATETIME(3) NOT NULL;

-- AlterTable
ALTER TABLE `Invoice` ADD COLUMN `paymentId` INTEGER NULL;

-- AlterTable
ALTER TABLE `User` MODIFY `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

-- AlterTable
ALTER TABLE `Vendor` ADD COLUMN `erpId` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `PaymentMatrix` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `companyId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `PaymentMatrix_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaymentMatrixApprover` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `matrixId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `clearanceLimit` DECIMAL(15, 2) NOT NULL,
    `sequenceOrder` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `PaymentMatrixApprover_matrixId_idx`(`matrixId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaymentApproval` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoiceId` INTEGER NOT NULL,
    `approverId` INTEGER NOT NULL,
    `status` ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
    `approvedAt` DATETIME(3) NULL,
    `comment` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `PaymentApproval_invoiceId_idx`(`invoiceId`),
    INDEX `PaymentApproval_approverId_idx`(`approverId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Payment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `companyId` INTEGER NOT NULL,
    `vendorId` INTEGER NOT NULL,
    `matrixId` INTEGER NOT NULL,
    `paymentMethod` ENUM('Ach', 'Check') NOT NULL,
    `totalAmount` DECIMAL(15, 2) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'Ready',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `paymentExportId` INTEGER NULL,

    INDEX `Payment_companyId_idx`(`companyId`),
    INDEX `Payment_vendorId_idx`(`vendorId`),
    INDEX `Payment_matrixId_idx`(`matrixId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaymentExport` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `companyId` INTEGER NOT NULL,
    `exportType` ENUM('Ach', 'Check') NOT NULL,
    `fileUrl` VARCHAR(2048) NOT NULL,
    `paymentCount` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `PaymentExport_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `Email_messageId_key` ON `Email`(`messageId`);

-- CreateIndex
CREATE INDEX `Email_senderEmail_idx` ON `Email`(`senderEmail`);

-- CreateIndex
CREATE INDEX `Email_toEmail_idx` ON `Email`(`toEmail`);

-- CreateIndex
CREATE INDEX `Email_recipientEmail_idx` ON `Email`(`recipientEmail`);

-- CreateIndex
CREATE INDEX `Email_receivedAt_idx` ON `Email`(`receivedAt`);

-- CreateIndex
CREATE INDEX `Email_publishStatus_idx` ON `Email`(`publishStatus`);

-- CreateIndex
CREATE UNIQUE INDEX `Vendor_companyId_erpId_key` ON `Vendor`(`companyId`, `erpId`);

-- AddForeignKey
ALTER TABLE `PaymentMatrix` ADD CONSTRAINT `PaymentMatrix_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentMatrixApprover` ADD CONSTRAINT `PaymentMatrixApprover_matrixId_fkey` FOREIGN KEY (`matrixId`) REFERENCES `PaymentMatrix`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentApproval` ADD CONSTRAINT `PaymentApproval_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentApproval` ADD CONSTRAINT `PaymentApproval_approverId_fkey` FOREIGN KEY (`approverId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `Vendor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_matrixId_fkey` FOREIGN KEY (`matrixId`) REFERENCES `PaymentMatrix`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_paymentExportId_fkey` FOREIGN KEY (`paymentExportId`) REFERENCES `PaymentExport`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentExport` ADD CONSTRAINT `PaymentExport_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `Payment`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
