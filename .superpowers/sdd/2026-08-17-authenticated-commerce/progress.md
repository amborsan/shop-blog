# SDD ledger — plan: docs/superpowers/plans/2026-08-17-authenticated-commerce.md

Execution mode: shared working directory because `/home/amb/Desktop/node/shop-blog` is not a Git repository. Commit ranges and Git diff packages are unavailable; each task uses explicit file inventories, test evidence, and review reports instead.

Task 1: reviewer warning resolved — read-only live schema check confirms none of `schema_migrations`, `sessions`, `carts`, or `cart_items` exists yet and preserved counts are users=10, orders=4, order_items=6, legacy_cart=0; Task 1 changed no frontend files.
Task 1: complete (files listed in task-1-review-package.md, review clean)
Task 2: complete (files listed in task-2-review-package.md, review clean; migration applied once, idempotent skip verified, preserved counts unchanged)
Task 3: complete (files listed in task-3-review-package.md, review clean)
Task 3: operational note — production deployment must confirm `trust proxy = 1` matches its TLS proxy topology; no current code defect.
Task 4: fix round 1/5 (3 addressed, 0 open — login minimum, constant-time hidden-account compare, failed-merge session persistence; files in task-4-fix-1-review-package.md)
Task 4: complete (files listed in task-4-review-package.md plus fix package, review clean)
Task 5: fix round 1/5 (3 addressed, 0 open — atomic add increments, serialized first-time merges, explicit ascending primary-key locks; files in task-5-fix-1-review-package.md)
Task 5: complete (files listed in task-5-review-package.md plus fix package, review clean)
Task 5: verification note — deterministic concurrency fakes cover lock shapes/interleavings; live MySQL commerce smoke remains Task 11.
Task 6: fix round 1/5 (1 addressed, 0 open — order authentication middleware scoped to order routes; files in task-6-fix-1-review-package.md)
Task 6: complete (files listed in task-6-review-package.md plus fix package, review clean)
Task 6: verification note — live checkout mutation remains Task 11; legacy orders/products schema was inspected read-only.
Task 7: fix round 1/5 (1 Important production race addressed, 1 Minor test isolation addressed; runtime/cache/token coordination files in task-7-fix-1-review-package.md)
Task 7: fix round 2/5 (remaining test-settlement proof addressed, 0 open; task-7-fix-2-review-package.md)
Task 7: complete (files listed in task-7-review-package.md plus fix packages, review clean)
Task 8: minor (deferred): login displays hard-coded field messages instead of exact Zod issue text for overlong values.
Task 8: minor (deferred): duplicate-submit, logout-failure, and SHOP-MANAGER route tests could be broader.
Task 8: minor (deferred): login/register mutation mocks lack per-test reset and may retain calls/implementations.
Task 8: fix round 1/5 (2 addressed, 0 open — mobile registration visibility and exact canonical admin-role matching; files in task-8-fix-1-review-package.md)
Task 8: complete (files listed in task-8-review-package.md plus fix package, scoped re-review clean)
Task 9: continuation found implementation already in progress; focused tests passed but lint/build exposed two unused test symbols and one typed catalog-link search mismatch.
Task 9: complete (files listed in task-9-review-package.md, self-review clean; focused 15, full frontend 78, lint and build pass)
Task 10: complete (files listed in task-10-review-package.md, self-review clean; focused 19, full frontend 87, lint and build pass)
Task 11: live commerce smoke passed and explicitly removed generated user/order/items/sessions while restoring product stock; documentation and migration roadmap updated.
Task 11: complete (files listed in task-11-review-package.md, self-review clean)
Final verification: backend 57/57, server syntax pass, db:verify pass, disposable smoke pass with cleanup assertions, frontend 87/87, lint pass, build pass.
Post-completion auth compatibility fix: preserved legacy users may have empty first/last names; session serialization now normalizes nullable legacy names, the frontend session contract accepts empty legacy names, and account controls fall back to username. Verification: backend 57/57, frontend 89/89, lint and build pass.
Post-completion admin routing fix: `/admin` dashboard was incorrectly mounted as the parent component without an Outlet, so child URLs changed while dashboard content remained. Dashboard moved to an index route and the parent now renders selected resources. Verification: frontend 90/90, lint and build pass.
Admin management follow-up: real searchable listing tables plus complete View and allowlisted Edit dialogs implemented for products, categories, brands, orders, posts, post categories, and users. New `/api/admin` list/detail/update boundary enforces exact canonical groups and CSRF; old unprotected CRUD routers remain unmounted. Verification: backend 60/60, frontend 92/92, lint/build pass, all seven live list queries pass.
Admin deletion follow-up: confirmed per-row Delete actions implemented for every managed resource. The API enforces exact admin authorization and CSRF, prevents self-deletion, reports dependency conflicts, and transactionally cleans up owned order items and post-category relationships. Verification: backend 61/61, frontend 93/93, lint/build pass; no live records were deleted during verification.
Legacy-data compatibility follow-up: order reads accept and accurately label legacy stored payment methods while checkout remains cash-on-delivery-only. Verification at this stage: backend 62/62, frontend 95/95, lint/build pass; live product/category/brand/blog contracts and Ali's full order list/detail validate.
Product hard-delete correction: migration `002_order_item_product_snapshots.sql` backfills immutable order-item product name/image snapshots, makes the live product reference optional with `ON DELETE SET NULL`, and preserves stored quantity/price. Admin deletion now hard-deletes products and invalidates affected public catalog/category/brand caches; public product list/detail and counts explicitly require active products. Migration and database verification pass. Product 111 was deleted exactly once (zero remaining product rows), its public detail returns 404, it is absent from the catalog, and order 20 still validates with the preserved `aaaaaaa` line item. Verification: backend 62/62, frontend 96/96, lint/build pass.
Theme and responsive-navigation follow-up: the storefront and admin workspace now share a persisted light/dark DaisyUI theme applied at the document root before render. Horizontal/always-expanded mobile navigation was replaced with accessible hamburger menus supporting explicit close controls, Escape/backdrop dismissal, and mobile account/cart access. Verification: backend 62/62, database verification, frontend 98/98, lint, and production build pass; in-app visual browser verification was unavailable because no browser surface was connected. Git metadata is now present, with all project files currently untracked relative to the imported initial commit.
