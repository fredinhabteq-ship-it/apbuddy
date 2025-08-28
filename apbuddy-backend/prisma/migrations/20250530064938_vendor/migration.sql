/*
  Warnings:

  - A unique constraint covering the columns `[invoiceId]` on the table `MatchReport` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `Vendor` MODIFY `status` ENUM('Pending', 'Approved', 'Disabled', 'Rejected') NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX `MatchReport_invoiceId_key` ON `MatchReport`(`invoiceId`);
