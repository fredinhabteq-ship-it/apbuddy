/*
  Warnings:

  - You are about to alter the column `status` on the `Invoice` table. The data in that column could be lost. The data in that column will be cast from `VarChar(191)` to `Enum(EnumId(4))`.
  - A unique constraint covering the columns `[ftpUsername]` on the table `Company` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `ftpSecretName` to the `Company` table without a default value. This is not possible if the table is not empty.
  - Added the required column `ftpUsername` to the `Company` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `Company` ADD COLUMN `ftpSecretName` VARCHAR(191) NOT NULL,
    ADD COLUMN `ftpUsername` VARCHAR(191) NOT NULL;

-- AlterTable
ALTER TABLE `Invoice` ADD COLUMN `invoiceDate` DATETIME(3) NULL,
    ADD COLUMN `needsReview` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `tax` DOUBLE NOT NULL DEFAULT 0,
    MODIFY `status` ENUM('Draft', 'Pending', 'Approved', 'Disputed', 'Rejected', 'PotentialFraud', 'ConfirmedFraud') NOT NULL,
    MODIFY `fraudFlagged` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `Vendor` ADD COLUMN `toleranceType` ENUM('PERCENTAGE', 'ABSOLUTE') NOT NULL DEFAULT 'PERCENTAGE',
    ADD COLUMN `toleranceValue` DOUBLE NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `Email` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `message_id` VARCHAR(191) NOT NULL,
    `subject` VARCHAR(191) NULL,
    `sender_email` VARCHAR(191) NULL,
    `to_email` VARCHAR(191) NULL,
    `recipient_email` VARCHAR(191) NULL,
    `received_at` DATETIME(3) NOT NULL,
    `gcs_path` VARCHAR(191) NULL,
    `publish_status` ENUM('pending', 'uploaded', 'published', 'error') NOT NULL DEFAULT 'pending',
    `headers` JSON NULL,
    `attachments` JSON NULL,
    `error_msg` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Email_message_id_key`(`message_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `Company_ftpUsername_key` ON `Company`(`ftpUsername`);
