-- Create the existing menu table. The SKU is deliberately added in the
-- following migration, after this table already contains menu records.
CREATE TABLE `menus` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(120) NOT NULL,
    `shop` VARCHAR(60) NOT NULL,
    `category` VARCHAR(30) NOT NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `spicyLevel` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
