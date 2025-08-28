/*
  Warnings:

  - You are about to drop the column `maxAmount` on the `ApprovalMatrix` table. All the data in the column will be lost.
  - You are about to drop the column `minAmount` on the `ApprovalMatrix` table. All the data in the column will be lost.
  - You are about to drop the column `roleRequired` on the `ApprovalMatrix` table. All the data in the column will be lost.
  - Added the required column `name` to the `ApprovalMatrix` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `ApprovalMatrix` DROP COLUMN `maxAmount`,
    DROP COLUMN `minAmount`,
    DROP COLUMN `roleRequired`,
    ADD COLUMN `isDefault` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `mode` ENUM('SEQUENTIAL', 'PARALLEL') NOT NULL DEFAULT 'SEQUENTIAL',
    ADD COLUMN `name` VARCHAR(191) NOT NULL;

-- CreateTable
CREATE TABLE `ApprovalMatrixEntry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `matrixId` INTEGER NOT NULL,
    `companyId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `clearance` DECIMAL(15, 2) NOT NULL,
    `sequenceOrder` INTEGER NULL,

    INDEX `ApprovalMatrixEntry_matrixId_idx`(`matrixId`),
    INDEX `ApprovalMatrixEntry_companyId_userId_idx`(`companyId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Outbox` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `aggregate` VARCHAR(191) NOT NULL,
    `eventType` VARCHAR(191) NOT NULL,
    `payload` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `publishedAt` DATETIME(3) NULL,

    INDEX `Outbox_publishedAt_idx`(`publishedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ApprovalMatrixEntry` ADD CONSTRAINT `ApprovalMatrixEntry_matrixId_fkey` FOREIGN KEY (`matrixId`) REFERENCES `ApprovalMatrix`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ApprovalMatrixEntry` ADD CONSTRAINT `ApprovalMatrixEntry_companyId_userId_fkey` FOREIGN KEY (`companyId`, `userId`) REFERENCES `CompanyUser`(`companyId`, `userId`) ON DELETE RESTRICT ON UPDATE CASCADE;
