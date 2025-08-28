/*
  Warnings:

  - You are about to drop the `PullMapping` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PushMapping` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE `PullMapping` DROP FOREIGN KEY `PullMapping_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `PushMapping` DROP FOREIGN KEY `PushMapping_companyId_fkey`;

-- DropTable
DROP TABLE `PullMapping`;

-- DropTable
DROP TABLE `PushMapping`;
