/*
  Warnings:

  - You are about to drop the column `parentId` on the `Company` table. All the data in the column will be lost.
  - The values [Supervisor,Approver] on the enum `CompanyUser_role` will be removed. If these variants are still used in the database, this will fail.

*/
-- DropForeignKey
ALTER TABLE `Company` DROP FOREIGN KEY `Company_parentId_fkey`;

-- DropIndex
DROP INDEX `Company_parentId_fkey` ON `Company`;

-- AlterTable
ALTER TABLE `Company` DROP COLUMN `parentId`,
    ADD COLUMN `isOrganization` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `organizationId` INTEGER NULL;

-- AlterTable
ALTER TABLE `CompanyUser` MODIFY `role` ENUM('OrganizationAdmin', 'SystemAdmin', 'SystemOperator', 'CompanyAdmin', 'APSupervisor', 'APStaff', 'InvoiceApprover', 'PaymentApprover', 'Vendor', 'Auditor') NOT NULL;

-- AlterTable
ALTER TABLE `Invoice` ADD COLUMN `rawInvoiceNumber` VARCHAR(191) NULL;

-- AddForeignKey
ALTER TABLE `Company` ADD CONSTRAINT `Company_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
