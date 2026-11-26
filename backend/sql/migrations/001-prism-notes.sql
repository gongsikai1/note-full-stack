-- Run once on databases created before the Prism release. New databases use schema.sql only.
ALTER TABLE `note`
  MODIFY `content` MEDIUMTEXT NOT NULL,
  ADD COLUMN `title` VARCHAR(72) NOT NULL DEFAULT '' AFTER `content`,
  ADD COLUMN `tags` JSON DEFAULT NULL AFTER `title`,
  ADD COLUMN `starred` TINYINT NOT NULL DEFAULT 0 AFTER `tags`;
