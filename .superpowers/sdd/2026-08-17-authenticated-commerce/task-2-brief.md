### Task 2: Add the repeatable authenticated-commerce migration

**Files:**
- Create: `backend/migrations/001_authenticated_commerce.sql`
- Create: `backend/src/db/migrate.js`
- Modify: `backend/package.json`
- Create: `backend/test/migration-contract.test.js`
- Create: `backend/.env.example`

**Interfaces:**
- Produces: `schema_migrations`, `sessions`, `carts`, and `cart_items`.
- Produces: `npm run db:migrate` and `npm run db:verify`.

- [ ] **Step 1: Write the migration contract test**

Read the SQL file as text and assert it contains all ownership and integrity constraints:

```js
assert.match(sql, /CREATE TABLE IF NOT EXISTS `sessions`/);
assert.match(sql, /UNIQUE KEY `uq_carts_user` \(`user_id`\)/);
assert.match(sql, /UNIQUE KEY `uq_carts_guest` \(`guest_key`\)/);
assert.match(sql, /CHECK \(\(`user_id` IS NULL\) <> \(`guest_key` IS NULL\)\)/);
assert.match(sql, /UNIQUE KEY `uq_cart_product` \(`cart_id`, `product_id`\)/);
assert.doesNotMatch(sql, /DROP TABLE `cart`/);
```

- [ ] **Step 2: Verify the migration contract test fails**

Run: `npm test -- test/migration-contract.test.js`

Expected: FAIL because the migration file does not exist.

- [ ] **Step 3: Write the additive SQL migration**

Use these exact table shapes:

```sql
CREATE TABLE IF NOT EXISTS `schema_migrations` (
  `name` varchar(190) NOT NULL,
  `applied_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `sessions` (
  `session_id` varchar(128) NOT NULL,
  `expires` int unsigned NOT NULL,
  `data` mediumtext,
  PRIMARY KEY (`session_id`),
  KEY `idx_sessions_expires` (`expires`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `carts` (
  `cart_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int DEFAULT NULL,
  `guest_key` char(64) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cart_id`),
  UNIQUE KEY `uq_carts_user` (`user_id`),
  UNIQUE KEY `uq_carts_guest` (`guest_key`),
  CONSTRAINT `fk_carts_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `chk_carts_owner` CHECK ((`user_id` IS NULL) <> (`guest_key` IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `cart_items` (
  `cart_item_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `cart_id` bigint unsigned NOT NULL,
  `product_id` int NOT NULL,
  `quantity` int NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cart_item_id`),
  UNIQUE KEY `uq_cart_product` (`cart_id`, `product_id`),
  KEY `idx_cart_items_product` (`product_id`),
  CONSTRAINT `fk_cart_items_cart` FOREIGN KEY (`cart_id`) REFERENCES `carts` (`cart_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cart_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`product_id`) ON DELETE RESTRICT,
  CONSTRAINT `chk_cart_items_quantity` CHECK (`quantity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

- [ ] **Step 4: Implement the ordered runner and scripts**

`migrate.js` loads `.sql` files lexicographically, skips names already in `schema_migrations`, executes repository-owned SQL using a dedicated MySQL connection with `multipleStatements: true`, records success, prints each applied/skipped name, and always closes the connection. Add:

```json
{
  "db:migrate": "node src/db/migrate.js",
  "db:verify": "node src/db/migrate.js --verify"
}
```

The `--verify` path queries `information_schema.tables`, `information_schema.statistics`, and `information_schema.table_constraints`; it exits non-zero unless all four tables, the two cart-owner unique keys, the cart-item unique key, and three new foreign keys exist.

- [ ] **Step 5: Document environment names without credentials**

Create `.env.example` containing only names and safe local defaults:

```dotenv
PORT=3000
NODE_ENV=development
DB_HOST=localhost
DB_PORT=3306
DB_USER=shop_app
DB_PASSWORD=change-me
DB_NAME=eshoplabor
DB_CONNECTION_LIMIT=10
SESSION_SECRET=replace-with-at-least-32-random-characters
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

- [ ] **Step 6: Run contract, migration, and verification**

Run:

```bash
npm test -- test/migration-contract.test.js
npm run db:migrate
npm run db:migrate
npm run db:verify
```

Expected: test PASS; first migration applies, second skips, verification passes, and the legacy `cart` row count is unchanged.

---
