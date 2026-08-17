# Task 6 Implementation Report

## Status

Completed. The backend now provides authenticated, CSRF-protected transactional checkout plus session-owned order list and detail reads. Checkout derives the customer exclusively from `req.session.auth.userId`, calculates all totals from locked product rows in integer cents, and never mounts the legacy user-ID commerce routes.

No Git repository was initialized and no commit was created.

## Files changed

- `backend/src/features/orders/order.schemas.js` — strict checkout input and positive order-ID schemas.
- `backend/src/features/orders/order.repository.js` — injected MySQL transactions, deterministic locking queries, legacy-compatible order writes, guarded stock changes, and owned read queries.
- `backend/src/features/orders/order.service.js` — integer-cent helpers, checkout decisions and ordering, normalized errors, and order response serialization.
- `backend/src/features/orders/order.routes.js` — authenticated `/checkout` and `/orders` routes using injected service dependencies.
- `backend/src/routes/api/index.js` — injected order repository/service construction and router mounting alongside auth, cart, and practice routes.
- `backend/test/order.service.test.js` — cents arithmetic, transaction order, stock/status validation, rollback/release, SQL-lock contract, snapshots, and ownership coverage using deterministic fakes.
- `backend/test/order.routes.test.js` — authentication, strict validation, CSRF-aware checkout, response, order-list, and neutral owned-404 coverage with no live database writes.
- `.superpowers/sdd/2026-08-17-authenticated-commerce/task-6-report.md` — this report.

## Endpoint and response contracts

All three routes use `requireAuthenticated`. The application-wide CSRF middleware continues to protect `POST /api/checkout`; safe order reads do not require a CSRF token.

### `POST /api/checkout`

Accepted request body:

```js
{
  shippingName: string,       // trimmed, 2..120
  shippingAddress: string,    // trimmed, 5..255
  shippingCity: string,       // trimmed, 2..100
  shippingCountry: string,    // trimmed, 2..100
  shippingZipcode: string,    // trimmed, 2..20
  paymentMethod: "cash_on_delivery",
  notes?: string,             // trimmed, at most 2000
}
```

The Zod object is strict. Client-controlled `orderTotal`, `shippingCost`, `taxAmount`, `discountAmount`, `userId`, card data, and every other unknown field are rejected with `400 VALIDATION_ERROR`.

Success is status `201`:

```js
{
  data: {
    orderId: number,
    subtotal: number,
    total: number,
    itemCount: number,
  },
}
```

`itemCount` counts order lines. Shipping, tax, and discount are persisted as zero, so `total` equals `subtotal`. Empty carts return `400 EMPTY_CART`. Missing, inactive, unavailable, insufficient-stock, or lost guarded-decrement products return `409 INSUFFICIENT_STOCK` with message `Requested quantity is unavailable`.

### `GET /api/orders`

Success is status `200`:

```js
{
  data: [
    {
      id: number,
      total: number,
      paymentMethod: string,
      orderStatus: string,
      shippingStatus: string,
      createdAt: Date | string,
      itemCount: number,
    },
  ],
}
```

The repository always filters `orders.uid = session userId`. No `uid` is exposed in the response.

### `GET /api/orders/:orderId`

Success is status `200`:

```js
{
  data: {
    id: number,
    total: number,
    paymentMethod: string,
    orderStatus: string,
    shippingStatus: string,
    createdAt: Date | string,
    itemCount: number,
    shippingName: string,
    shippingAddress: string,
    shippingCity: string,
    shippingCountry: string,
    shippingZipcode: string,
    notes: string | null,
    items: [
      {
        id: number,
        productId: number,
        name: string | null,
        image: string | null,
        quantity: number,
        unitPrice: number,
        subtotal: number,
      },
    ],
  },
}
```

The order query is exactly owner-scoped with `WHERE o.id = ? AND o.uid = ?`. A nonexistent order and another customer's existing order both return the same status `404`, code `ORDER_NOT_FOUND`, and message `Order not found`. Items return the stored `order_items.price` snapshot while name/image are joined from the current product row.

## Transaction and lock ordering

Checkout uses one acquired connection and this event order:

1. Acquire the connection and begin the transaction.
2. Lock the one owner cart through the unique user key: `WHERE user_id = ? ... FOR UPDATE`.
3. Lock that cart's item rows separately with `WHERE cart_id = ? ORDER BY product_id ASC FOR UPDATE`.
4. Sort referenced product IDs numerically and lock each exact product primary key separately with `WHERE product_id = ? FOR UPDATE`.
5. Only after every product lock is held, validate that each row exists, is active, has its stock flag set, and has enough quantity.
6. Calculate each effective unit price and all line totals in integer cents.
7. Insert one legacy-compatible `orders` row with pending order/shipping statuses and zero shipping, tax, and discount.
8. Bulk insert all `order_items` with effective-price snapshots.
9. Decrement each product once in ascending product-ID order using `WHERE product_stock_qty >= ?` plus active/stock predicates. A zero-row update throws the stock conflict.
10. Delete the locked cart only after the order, item snapshots, and stock changes succeed.
11. Commit and release.

This owner-cart → cart-items → exact-products ordering is compatible with Task 5 cart mutation locks. There is no multi-owner `OR` locking query and no optimizer-dependent product-set lock. Any thrown error after connection acquisition attempts rollback, preserves the original error if rollback also fails, and releases in `finally`. Empty carts and stock conflicts therefore cannot leave an order, item snapshot, stock decrement, or cart deletion committed.

## Exact commands and results

### Read-only legacy-schema compatibility inspection

```bash
cd /home/amb/Desktop/node/shop-blog/backend
node --input-type=module -e "import 'dotenv/config'; import mysql from 'mysql2/promise'; const c=await mysql.createConnection({host:process.env.DB_HOST||'localhost',port:Number.parseInt(process.env.DB_PORT||'3306',10),user:process.env.DB_USER||'root',password:process.env.DB_PASSWORD||'',database:process.env.DB_NAME||'eshoplabor'}); for (const table of ['orders','order_items','products']) { const [rows]=await c.query('SHOW COLUMNS FROM ??',[table]); console.log(table, rows.map(({Field,Type,Null,Key,Default})=>({Field,Type,Null,Key,Default}))); } await c.end();"
```

Result: exit `0`. Confirmed the existing `orders`, `order_items`, and `products` columns and types used by the repository, including decimal totals/prices and the legacy timestamp/status/shipping columns. This command performed no writes.

### TDD red phase

```bash
cd /home/amb/Desktop/node/shop-blog/backend
npm test -- test/order.service.test.js test/order.routes.test.js
```

Result before implementation: exit `1`; both test files failed with the expected `ERR_MODULE_NOT_FOUND` errors for the absent `order.routes.js` and `order.repository.js` modules. The runner reported 0 passing and 2 failing test files.

### Final focused verification

```bash
npm test -- test/order.service.test.js test/order.routes.test.js
```

Result: exit `0`; 14 tests passed, 0 failed, duration 351.782 ms.

### Final full backend verification

```bash
npm test
```

Result: exit `0`; 56 tests passed, 0 failed, duration 2.293 s. The printed `private SQL text` and `merge failed` server traces are intentional existing error-path assertions; their tests passed.

### Database verification

```bash
npm run db:verify
```

Result: exit `0`; printed `Database verification passed.`

### Syntax verification

```bash
node --check src/features/orders/order.schemas.js && node --check src/features/orders/order.repository.js && node --check src/features/orders/order.service.js && node --check src/features/orders/order.routes.js && node --check src/routes/api/index.js && node --check test/order.service.test.js && node --check test/order.routes.test.js
```

Result: exit `0`; all seven touched JavaScript files passed with no syntax output.

## Self-review

- Re-read every Task 6 brief requirement against the final implementation.
- Confirmed the checkout Zod schema matches the exact accepted names and bounds and rejects client totals and unsupported payment methods.
- Confirmed identity comes only from the session and all three endpoints reject guests before calling the service.
- Confirmed API-wide CSRF still applies to checkout and no route-local bypass was added.
- Confirmed cart, cart-item, and product locks are separate; cart items and exact product IDs use deterministic ascending product order.
- Confirmed all stock/status validation occurs after product locks, and the guarded update catches a last-moment zero-row decrement.
- Confirmed effective prices are converted to cents before multiplication/aggregation and the stored item price is the locked effective-price snapshot.
- Confirmed order insertion precedes one bulk item insertion, stock decrements precede cart deletion, and commit follows deletion.
- Confirmed success, empty-cart, pre-write conflict, post-insert decrement conflict, callback failure, rollback, commit, and release paths are covered by injected fakes.
- Confirmed list and detail SQL bind the session user, the detail query combines order ID and owner, and item reads happen only after the owned order is found.
- Confirmed route, service, repository, and top-level router dependencies remain injectable.
- Confirmed `createApiRouter` still mounts auth, cart, and practice routes, adds the new order router, and does not mount `commerce.routes.js` or other legacy user-ID commerce routes.
- Mutation-check review: removing strictness, session guards, integer-cent calculation, deterministic lock order, any stock predicate, bulk snapshot insert, guarded decrement, rollback/release, cart-delete ordering, or owner predicate would fail at least one focused test.
- Confirmed all Task 6 tests use in-memory services or deterministic database fakes and never insert, update, or delete live orders, stock, or carts.

## Concerns

- Per the explicit isolation requirement, no live checkout smoke test was run. The mutation SQL was checked through a strict fake executor, while live compatibility was limited to read-only column inspection and `db:verify`.
- `db:verify` currently verifies the authenticated-commerce migration objects (`sessions`, `carts`, and `cart_items`) but not the pre-existing legacy `orders`, `order_items`, or `products` columns. This task performed a separate read-only compatibility check; deployments with independently drifted legacy schemas would need equivalent validation.
- There is no Git metadata in this project, so no diff/commit-based handoff is available.

## Fix Round 1

### Finding addressed

The order router previously installed `requireAuthenticated` as pathless router middleware. Because `createApiRouter` mounts the order router pathlessly before `practiceRoutes`, the guard intercepted every guest request that did not match the earlier auth or cart routers. Public practice endpoints such as `/api/health`, products, categories, brands, and posts therefore returned `401` without reaching their handlers.

`backend/src/features/orders/order.routes.js` now attaches `requireAuthenticated` directly to `POST /checkout`, `GET /orders`, and `GET /orders/:orderId`. Requests outside those three declarations fall through to the next router, while every order route retains its existing guest rejection.

`backend/test/order.routes.test.js` now mounts a public practice `/health` probe after the real order router. The named regression `unauthenticated public practice endpoints remain reachable after order routes` proves a guest receives the public `200` response and that no order service method is called. The existing named test `checkout, order list, and order detail all require session authentication` continues to prove all three order routes return `401 UNAUTHENTICATED` for guests.

### TDD evidence and exact verification

Regression red command:

```bash
cd /home/amb/Desktop/node/shop-blog/backend
npm test -- test/order.routes.test.js
```

Result before the production fix: exit `1`; 5 tests ran, 4 passed and the new public-practice regression failed for the intended reason with `401 !== 200`.

Focused green command:

```bash
npm test -- test/order.service.test.js test/order.routes.test.js
```

Result: exit `0`; 15 tests passed, 0 failed, duration 332.702 ms.

Full backend command:

```bash
npm test
```

Result: exit `0`; 57 tests passed, 0 failed, duration 2.258 s. The printed `private SQL text` and `merge failed` traces remain intentional passing error-path tests.

Syntax command:

```bash
node --check src/features/orders/order.routes.js && node --check test/order.routes.test.js
```

Result: exit `0`; both files passed with no syntax output.

### Fix Round 1 self-review and concerns

- Confirmed there is no pathless authentication middleware left in the pathlessly mounted order router.
- Confirmed the three order declarations each include `requireAuthenticated` before validation or service invocation.
- Confirmed the integration regression exercises the real `createOrderRouter` followed by a downstream public router through `createApp`, rather than checking source text or Express internals.
- Confirmed guest checkout still supplies a valid CSRF token before reaching the authentication guard, preserving the intended `401` assertion rather than an unrelated API-wide `403`.
- Confirmed the change is limited to middleware scope and does not alter checkout, ownership, transaction, or response contracts.
- No new concerns beyond the existing live-checkout isolation, legacy-schema verification, and no-Git limitations above.
