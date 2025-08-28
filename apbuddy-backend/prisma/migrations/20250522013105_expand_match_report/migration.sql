/*
  Warnings:

  - You are about to drop the column `method` on the `MatchReportLine` table. All the data in the column will be lost.
  - You are about to drop the column `score` on the `MatchReportLine` table. All the data in the column will be lost.
  - Added the required column `matchType` to the `MatchReport` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `MatchReport` table without a default value. This is not possible if the table is not empty.
  - Added the required column `matchMethod` to the `MatchReportLine` table without a default value. This is not possible if the table is not empty.
  - Added the required column `matchType` to the `MatchReportLine` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `MatchReportLine` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `MatchReport` ADD COLUMN `lineLevelToleranceUsed` DOUBLE NULL,
    ADD COLUMN `matchScore` DOUBLE NULL,
    ADD COLUMN `matchType` ENUM('ONE_WAY', 'TWO_WAY', 'THREE_WAY') NOT NULL,
    ADD COLUMN `matchingEngineVersion` VARCHAR(191) NULL,
    ADD COLUMN `updatedAt` DATETIME(3) NOT NULL;

-- AlterTable
ALTER TABLE `MatchReportLine` DROP COLUMN `method`,
    DROP COLUMN `score`,
    ADD COLUMN `lineLevelToleranceUsed` DOUBLE NULL,
    ADD COLUMN `matchMethod` ENUM('exact', 'productCode', 'fuzzy', 'embedding', 'llm', 'none') NOT NULL,
    ADD COLUMN `matchScore` DOUBLE NULL,
    ADD COLUMN `matchType` ENUM('ONE_WAY', 'TWO_WAY', 'THREE_WAY') NOT NULL,
    ADD COLUMN `matchingEngineVersion` VARCHAR(191) NULL,
    ADD COLUMN `updatedAt` DATETIME(3) NOT NULL;

-- AlterTable
ALTER TABLE `Vendor` MODIFY `priceToleranceTiers` VARCHAR(191) NULL;
