/*
  Warnings:

  - You are about to drop the column `fileCategory` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `locationId` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `mappedName` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `originalName` on the `Document` table. All the data in the column will be lost.
  - You are about to alter the column `filePath` on the `Document` table. The data in that column could be lost. The data in that column will be cast from `VarChar(191)` to `Enum(EnumId(9))`.
  - You are about to alter the column `fileType` on the `Document` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(5))` to `VarChar(191)`.
  - You are about to drop the `FileLocation` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `fileMimeType` to the `Document` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `Document` DROP FOREIGN KEY `Document_locationId_fkey`;

-- DropForeignKey
ALTER TABLE `FileLocation` DROP FOREIGN KEY `FileLocation_companyId_fkey`;

-- DropIndex
DROP INDEX `Document_locationId_idx` ON `Document`;

-- AlterTable
ALTER TABLE `Document` DROP COLUMN `fileCategory`,
    DROP COLUMN `locationId`,
    DROP COLUMN `mappedName`,
    DROP COLUMN `originalName`,
    ADD COLUMN `fileLocation` VARCHAR(191) NULL,
    ADD COLUMN `fileMimeType` ENUM('purchase_order', 'receiving_file', 'vendor_master_file', 'invoice', 'invoice_export', 'invoice_approved_export', 'vendor_update_export', 'payment_check_export', 'payment_ach_export') NOT NULL,
    MODIFY `filePath` ENUM('purchase_order', 'receiving_file', 'vendor_master_file', 'invoice', 'invoice_export', 'invoice_approved_export', 'vendor_update_export', 'payment_check_export', 'payment_ach_export') NOT NULL,
    MODIFY `fileType` VARCHAR(191) NOT NULL;

-- DropTable
DROP TABLE `FileLocation`;
