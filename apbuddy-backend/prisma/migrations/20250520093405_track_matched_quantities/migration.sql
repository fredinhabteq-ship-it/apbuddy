-- AlterTable
ALTER TABLE `PurchaseOrderItem` ADD COLUMN `matchedQuantity` DECIMAL(15, 2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `ReceivingFileItem` ADD COLUMN `matchedQuantity` DOUBLE NOT NULL DEFAULT 0;
