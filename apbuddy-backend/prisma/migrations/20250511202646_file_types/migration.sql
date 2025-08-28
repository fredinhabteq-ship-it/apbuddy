/*
  Warnings:

  - You are about to alter the column `fileType` on the `Document` table. The data in that column could be lost. The data in that column will be cast from `VarChar(191)` to `Enum(EnumId(8))`.

*/
-- AlterTable
ALTER TABLE `Document` MODIFY `fileType` ENUM('purchase_order', 'receiving_file', 'vendor_master_file', 'invoice', 'invoice_export', 'invoice_approved_export', 'vendor_update_export', 'payment_check_export', 'payment_ach_export') NOT NULL;
