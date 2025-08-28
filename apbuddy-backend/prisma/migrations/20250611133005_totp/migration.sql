-- AlterTable
ALTER TABLE `User` ADD COLUMN `totpSecret` VARCHAR(191) NULL,
    ADD COLUMN `twoFactorEnabled` BOOLEAN NOT NULL DEFAULT false;
