-- Add SKU to an already-populated menus table. Backfill existing rows before
-- enforcing NOT NULL and uniqueness so the migration is safe for its ten rows.
ALTER TABLE `menus` ADD COLUMN `sku` VARCHAR(20) NULL;

UPDATE `menus`
SET `sku` = CONCAT('MENU-', LPAD(`id`, 4, '0'))
WHERE `sku` IS NULL;

ALTER TABLE `menus` MODIFY `sku` VARCHAR(20) NOT NULL;

CREATE UNIQUE INDEX `menus_sku_key` ON `menus`(`sku`);
