-- CreateTable
CREATE TABLE `LineConsumption` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoiceId` INTEGER NOT NULL,
    `invoiceItemId` INTEGER NOT NULL,
    `poItemId` INTEGER NULL,
    `rfItemId` INTEGER NULL,
    `consumedQuantity` DECIMAL(15, 2) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reversed` BOOLEAN NOT NULL DEFAULT false,

    INDEX `LineConsumption_invoiceId_idx`(`invoiceId`),
    INDEX `LineConsumption_poItemId_idx`(`poItemId`),
    INDEX `LineConsumption_rfItemId_idx`(`rfItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `LineConsumption` ADD CONSTRAINT `LineConsumption_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LineConsumption` ADD CONSTRAINT `LineConsumption_invoiceItemId_fkey` FOREIGN KEY (`invoiceItemId`) REFERENCES `InvoiceItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LineConsumption` ADD CONSTRAINT `LineConsumption_poItemId_fkey` FOREIGN KEY (`poItemId`) REFERENCES `PurchaseOrderItem`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LineConsumption` ADD CONSTRAINT `LineConsumption_rfItemId_fkey` FOREIGN KEY (`rfItemId`) REFERENCES `ReceivingFileItem`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
