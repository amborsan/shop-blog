# Task 2 review package

Git diff unavailable because the project is not a Git repository. Review the complete current contents of the files below; they are the exact Task 2 changes.

## Changed files

- `/home/amb/Desktop/node/shop-blog/backend/migrations/001_authenticated_commerce.sql`
- `/home/amb/Desktop/node/shop-blog/backend/src/db/migrate.js`
- `/home/amb/Desktop/node/shop-blog/backend/package.json`
- `/home/amb/Desktop/node/shop-blog/backend/test/migration-contract.test.js`
- `/home/amb/Desktop/node/shop-blog/backend/.env.example`

## Known pre-task state

- The migration SQL, migration runner, migration contract test, and `.env.example` did not exist.
- `backend/package.json` had the Task 1 scripts and dependencies but no `db:migrate` or `db:verify` scripts.
- The live database had no `schema_migrations`, `sessions`, `carts`, or `cart_items` tables before Task 2.
- Preserved live row counts before Task 2 were users=10, orders=4, order_items=6, legacy cart=0.

## Evidence

- Brief: `/home/amb/Desktop/node/shop-blog/.superpowers/sdd/2026-08-17-authenticated-commerce/task-2-brief.md`
- Report: `/home/amb/Desktop/node/shop-blog/.superpowers/sdd/2026-08-17-authenticated-commerce/task-2-report.md`

Review only Task 2. Return specification and code-quality verdicts with file:line evidence and severity for every finding.
