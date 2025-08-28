/*
  Warnings:

  - You are about to alter the column `status` on the `receivingfile` table. The data in that column could be lost. The data in that column will be cast from `VarChar(191)` to `Enum(EnumId(4))`.

*/
-- DropForeignKey
ALTER TABLE `CompanyUser` DROP FOREIGN KEY `CompanyUser_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `CompanyUser` DROP FOREIGN KEY `CompanyUser_userId_fkey`;

-- AlterTable
ALTER TABLE `ReceivingFile` MODIFY `status` ENUM('Pending', 'Approved', 'Rejected') NOT NULL;

-- CreateTable
CREATE TABLE `CompanyAddress` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `address` VARCHAR(191) NOT NULL,
    `companyId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CompanyAddress_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CompanyUser` ADD CONSTRAINT `FK_CompanyUser_User` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyUser` ADD CONSTRAINT `FK_CompanyUser_Company` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompanyAddress` ADD CONSTRAINT `CompanyAddress_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
