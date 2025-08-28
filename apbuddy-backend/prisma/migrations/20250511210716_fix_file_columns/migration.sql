/*
  Warnings:

  - You are about to drop the column `fileLocation` on the `Document` table. All the data in the column will be lost.
  - You are about to alter the column `filePath` on the `Document` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(3))` to `VarChar(191)`.
  - You are about to alter the column `fileType` on the `Document` table. The data in that column could be lost. The data in that column will be cast from `VarChar(191)` to `Enum(EnumId(8))`.
  - You are about to alter the column `fileMimeType` on the `Document` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(11))` to `VarChar(191)`.

*/
-- AlterTable
ALTER TABLE `Document` DROP COLUMN `fileLocation`,
    MODIFY `filePath` VARCHAR(191) NOT NULL,
    MODIFY `fileType` ENUM('purchase_order', 'receiving_file', 'vendor_master_file', 'invoice', 'invoice_export', 'invoice_approved_export', 'vendor_update_export', 'payment_check_export', 'payment_ach_export') NOT NULL,
    MODIFY `fileMimeType` VARCHAR(191) NOT NULL;
