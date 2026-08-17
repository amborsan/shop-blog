# Task 6 review package

Git diff unavailable. Review complete current contents of all Task 6 files.

## Changed files

- `/home/amb/Desktop/node/shop-blog/backend/src/features/orders/order.schemas.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/src/features/orders/order.repository.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/src/features/orders/order.service.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/src/features/orders/order.routes.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/test/order.service.test.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/test/order.routes.test.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/src/routes/api/index.js` (modified)

## Prior interfaces

- Task 5 cart mutations use cart -> line -> product lock ordering and expose session-owned `/cart` routes.
- Task 3 supplies API-wide CSRF and `requireAuthenticated`.
- Existing `orders` and `order_items` tables and historical rows must remain compatible.
- Before Task 6, live API wiring had no new checkout/order router and legacy user-ID commerce routes remained unmounted.

## Evidence

- Brief: `/home/amb/Desktop/node/shop-blog/.superpowers/sdd/2026-08-17-authenticated-commerce/task-6-brief.md`
- Report: `/home/amb/Desktop/node/shop-blog/.superpowers/sdd/2026-08-17-authenticated-commerce/task-6-report.md`

Review Task 6 only. Inspect focused unchanged code only for named lock-order, schema-compatibility, or ownership risks.
