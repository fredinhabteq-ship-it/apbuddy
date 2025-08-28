/*
  Warnings:

  - Made the column `subject` on table `Email` required. This step will fail if there are existing NULL values in that column.
  - Made the column `sender_email` on table `Email` required. This step will fail if there are existing NULL values in that column.
  - Made the column `to_email` on table `Email` required. This step will fail if there are existing NULL values in that column.
  - Made the column `recipient_email` on table `Email` required. This step will fail if there are existing NULL values in that column.
  - Made the column `gcs_path` on table `Email` required. This step will fail if there are existing NULL values in that column.
  - Made the column `headers` on table `Email` required. This step will fail if there are existing NULL values in that column.
  - Made the column `attachments` on table `Email` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE `Email` MODIFY `subject` VARCHAR(191) NOT NULL,
    MODIFY `sender_email` VARCHAR(191) NOT NULL,
    MODIFY `to_email` VARCHAR(191) NOT NULL,
    MODIFY `recipient_email` VARCHAR(191) NOT NULL,
    MODIFY `gcs_path` VARCHAR(191) NOT NULL,
    MODIFY `headers` JSON NOT NULL,
    MODIFY `attachments` JSON NOT NULL;

-- CreateIndex
CREATE INDEX `Email_sender_email_idx` ON `Email`(`sender_email`);

-- CreateIndex
CREATE INDEX `Email_to_email_idx` ON `Email`(`to_email`);

-- CreateIndex
CREATE INDEX `Email_recipient_email_idx` ON `Email`(`recipient_email`);

-- CreateIndex
CREATE INDEX `Email_received_at_idx` ON `Email`(`received_at`);

-- CreateIndex
CREATE INDEX `Email_publish_status_idx` ON `Email`(`publish_status`);
