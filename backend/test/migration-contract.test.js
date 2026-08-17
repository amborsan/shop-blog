import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.join(
  testDirectory,
  "..",
  "migrations",
  "001_authenticated_commerce.sql",
);
const snapshotMigrationPath = path.join(
  testDirectory,
  "..",
  "migrations",
  "002_order_item_product_snapshots.sql",
);

test("authenticated-commerce migration preserves cart ownership constraints", () => {
  const sql = fs.readFileSync(migrationPath, "utf8");

  assert.match(sql, /CREATE TABLE IF NOT EXISTS `sessions`/);
  assert.match(sql, /UNIQUE KEY `uq_carts_user` \(`user_id`\)/);
  assert.match(sql, /UNIQUE KEY `uq_carts_guest` \(`guest_key`\)/);
  assert.match(sql, /CHECK \(\(`user_id` IS NULL\) <> \(`guest_key` IS NULL\)\)/);
  assert.match(sql, /UNIQUE KEY `uq_cart_product` \(`cart_id`, `product_id`\)/);
  assert.doesNotMatch(sql, /DROP TABLE `cart`/);
});

test("order-item snapshot migration permits product deletion without losing history", () => {
  const sql = fs.readFileSync(snapshotMigrationPath, "utf8");

  assert.match(sql, /ADD COLUMN `product_name` varchar\(255\)/);
  assert.match(sql, /ADD COLUMN `product_image` varchar\(255\)/);
  assert.match(sql, /UPDATE `order_items` AS `oi`/);
  assert.match(sql, /ON DELETE SET NULL/);
  assert.doesNotMatch(sql, /DELETE FROM `order_items`/);
});
