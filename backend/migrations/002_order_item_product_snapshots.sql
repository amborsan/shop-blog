ALTER TABLE `order_items`
  ADD COLUMN `product_name` varchar(255) NULL AFTER `product_id`,
  ADD COLUMN `product_image` varchar(255) NULL AFTER `product_name`;

UPDATE `order_items` AS `oi`
INNER JOIN `products` AS `p` ON `p`.`product_id` = `oi`.`product_id`
SET
  `oi`.`product_name` = `p`.`product_name`,
  `oi`.`product_image` = `p`.`product_img`;

ALTER TABLE `order_items`
  DROP FOREIGN KEY `fk_order_items_products`;

ALTER TABLE `order_items`
  MODIFY `product_id` int NULL,
  MODIFY `product_name` varchar(255) NOT NULL;

ALTER TABLE `order_items`
  ADD CONSTRAINT `fk_order_items_products`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`product_id`) ON DELETE SET NULL;
