/*
  Warnings:

  - You are about to drop the column `lineItemEmbeddingThreshold` on the `Company` table. All the data in the column will be lost.
  - You are about to drop the column `lineItemEmbeddingTrigger` on the `Company` table. All the data in the column will be lost.
  - You are about to drop the column `lineItemFuzzyThreshold` on the `Company` table. All the data in the column will be lost.
  - You are about to drop the column `lineItemOverallMin` on the `Company` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `Company` DROP COLUMN `lineItemEmbeddingThreshold`,
    DROP COLUMN `lineItemEmbeddingTrigger`,
    DROP COLUMN `lineItemFuzzyThreshold`,
    DROP COLUMN `lineItemOverallMin`;

-- CreateTable
CREATE TABLE `InvoicePurchaseOrder` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoiceId` INTEGER NOT NULL,
    `purchaseOrderId` INTEGER NOT NULL,

    INDEX `InvoicePurchaseOrder_invoiceId_idx`(`invoiceId`),
    INDEX `InvoicePurchaseOrder_purchaseOrderId_idx`(`purchaseOrderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MatchReport` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoiceId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MatchReport_invoiceId_idx`(`invoiceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MatchReportLine` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reportId` INTEGER NOT NULL,
    `invoiceItemId` INTEGER NOT NULL,
    `poItemId` INTEGER NULL,
    `rfItemId` INTEGER NULL,
    `method` ENUM('exact', 'product_code_jw', 'fuzzy', 'embedding', 'llm', 'none') NOT NULL,
    `score` DOUBLE NOT NULL,
    `priceDelta` DECIMAL(15, 2) NULL,
    `qtyDelta` DECIMAL(15, 2) NULL,
    `status` ENUM('match', 'partial', 'none') NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MatchReportLine_reportId_idx`(`reportId`),
    INDEX `MatchReportLine_invoiceItemId_idx`(`invoiceItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompanyConfig` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `companyId` INTEGER NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `value` VARCHAR(191) NOT NULL,

    INDEX `CompanyConfig_companyId_idx`(`companyId`),
    UNIQUE INDEX `CompanyConfig_companyId_key_key`(`companyId`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `InvoicePurchaseOrder` ADD CONSTRAINT `InvoicePurchaseOrder_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoicePurchaseOrder` ADD CONSTRAINT `InvoicePurchaseOrder_purchaseOrderId_fkey` FOREIGN KEY (`purchaseOrderId`) REFERENCES `PurchaseOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MatchReport` ADD CONSTRAINT `MatchReport_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MatchReportLine` ADD CONSTRAINT `MatchReportLine_reportId_fkey` FOREIGN KEY (`reportId`) REFERENCES `MatchReport`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MatchReportLine` ADD CONSTRAINT `MatchReportLine_invoiceItemId_fkey` FOREIGN KEY (`invoiceItemId`) REFERENCES `InvoiceItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MatchReportLine` ADD CONSTRAINT `MatchReportLine_poItemId_fkey` FOREIGN KEY (`poItemId`) REFERENCES `PurchaseOrderItem`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MatchReportLine` ADD CONSTRAINT `MatchReportLine_rfItemId_fkey` FOREIGN KEY (`rfItemId`) REFERENCES `ReceivingFileItem`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyConfig` ADD CONSTRAINT `CompanyConfig_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
