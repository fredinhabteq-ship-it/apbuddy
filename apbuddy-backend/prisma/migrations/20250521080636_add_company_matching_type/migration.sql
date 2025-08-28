/*
  Warnings:

  - A unique constraint covering the columns `[companyId,vendorId,invoiceNumber]` on the table `Invoice` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `Company` ADD COLUMN `matchingType` ENUM('ONE_WAY', 'TWO_WAY', 'THREE_WAY') NOT NULL DEFAULT 'THREE_WAY';

-- CreateIndex
CREATE UNIQUE INDEX `Invoice_companyId_vendorId_invoiceNumber_key` ON `Invoice`(`companyId`, `vendorId`, `invoiceNumber`);
