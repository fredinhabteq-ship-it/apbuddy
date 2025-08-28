-- CreateTable
CREATE TABLE `FileMapping` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `companyId` INTEGER NOT NULL,
    `fileType` ENUM('purchase_order', 'receiving_file', 'vendor_master_file', 'invoice', 'invoice_export', 'invoice_approved_export', 'vendor_update_export', 'payment_check_export', 'payment_ach_export') NOT NULL,
    `mapping` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `FileMapping_companyId_fileType_key`(`companyId`, `fileType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `FileMapping` ADD CONSTRAINT `FileMapping_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
