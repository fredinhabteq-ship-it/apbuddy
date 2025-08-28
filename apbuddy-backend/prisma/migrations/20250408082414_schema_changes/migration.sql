-- AlterTable
ALTER TABLE `InvoiceItem` MODIFY `productCode` VARCHAR(191) NULL,
    MODIFY `subtotal` DOUBLE NULL,
    MODIFY `unitOfMeasure` VARCHAR(191) NULL,
    MODIFY `discount` DOUBLE NULL,
    MODIFY `taxRate` DOUBLE NULL,
    MODIFY `taxAmount` DOUBLE NULL;
