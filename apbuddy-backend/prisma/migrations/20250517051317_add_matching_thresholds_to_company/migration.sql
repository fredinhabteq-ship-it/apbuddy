-- AlterTable
ALTER TABLE `Company` ADD COLUMN `lineItemEmbeddingThreshold` DOUBLE NOT NULL DEFAULT 0.5,
    ADD COLUMN `lineItemEmbeddingTrigger` DOUBLE NOT NULL DEFAULT 0.65,
    ADD COLUMN `lineItemFuzzyThreshold` DOUBLE NOT NULL DEFAULT 0.8,
    ADD COLUMN `lineItemOverallMin` DOUBLE NOT NULL DEFAULT 0.6;
