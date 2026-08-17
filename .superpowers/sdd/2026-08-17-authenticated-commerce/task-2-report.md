# Task 2 Report — Repeatable Authenticated-Commerce Migration

## Status

DONE

## Files changed

- `backend/migrations/001_authenticated_commerce.sql` (new)
- `backend/src/db/migrate.js` (new)
- `backend/package.json` (modified)
- `backend/test/migration-contract.test.js` (new)
- `backend/.env.example` (new)

## Schema changes

- Adds `schema_migrations` to record successfully applied lexicographically ordered migration filenames.
- Adds session-store-compatible `sessions` with primary key `session_id` and expiry index `idx_sessions_expires`.
- Adds `carts` with exactly one owner (`user_id` or `guest_key`), unique user/guest ownership keys, timestamp columns, and a cascading `users` foreign key.
- Adds `cart_items` with one product per cart, a positive-quantity check, product lookup index, cascading cart foreign key, and restrictive product foreign key.
- Preserves the legacy `cart` table and does not alter existing `users`, `orders`, or `order_items` rows.

## Commands and results

| Command | Result |
| --- | --- |
| `npm test -- test/migration-contract.test.js` (before migration file) | Expected RED result: exit 1 with `ENOENT` for `migrations/001_authenticated_commerce.sql`. |
| `npm test -- test/migration-contract.test.js` | Exit 0; 1/1 contract test passed. |
| `npm run db:migrate` | Exit 0; printed `Applied 001_authenticated_commerce.sql`. |
| `npm run db:migrate` | Exit 0; printed `Skipped 001_authenticated_commerce.sql`. |
| `npm run db:verify` | First invocation correctly exposed a verifier implementation issue: MySQL metadata result keys were uppercase while the code read lowercase keys. |
| `npm run db:verify` (after result aliases were corrected) | Exit 0; printed `Database verification passed.` |
| `npm test` | Exit 0; 4/4 tests passed. The existing intentional error-path test logs `Server error: Error: private SQL text` while still passing. |
| `node --check src/db/migrate.js && node --check test/migration-contract.test.js` | Exit 0. |
| `node --input-type=module -e "…JSON.parse(package.json)…"` plus migration-constraint `rg` check | Exit 0; package manifest parses and all required SQL constraints are present. |

## Preserved row counts

| Table | Before | After |
| --- | ---: | ---: |
| `users` | 10 | 10 |
| `orders` | 4 | 4 |
| `order_items` | 6 | 6 |
| legacy `cart` | 0 | 0 |

## Self-review

- The runner creates its own `mysql2/promise` connection with `multipleStatements: true`, reads only `.sql` files in lexicographic order, records a migration only after the file executes, and closes the connection in `finally`.
- `--verify` checks `information_schema.tables`, `information_schema.statistics` (including `non_unique = 0`), and `information_schema.table_constraints` for all required objects.
- The SQL contract test asserts the required ownership/uniqueness expressions and rejects a legacy `cart` drop.
- `.env.example` contains only the requested variable names and safe local defaults; no live credentials were added.

## Concerns

None.
