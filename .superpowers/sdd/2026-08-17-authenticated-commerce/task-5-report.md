# Task 5 Implementation Report

## Status

Completed. The backend now has a durable, session-owned cart API for guests and authenticated customers, HMAC guest ownership, and transactional guest-to-customer cart merging. The temporary live auth no-ops and the process-global in-memory cart routes were removed. No Git repository was initialized and no commit was created.

## Changed files

- `backend/src/features/cart/cart.schemas.js` — strict Zod inputs for add, quantity replacement, and item path parameters.
- `backend/src/features/cart/cart.owner.js` — HMAC-SHA-256 guest keys and user-first request ownership resolution.
- `backend/src/features/cart/cart.repository.js` — injectable MySQL cart reads/writes, stock-qualified product lookup, item upserts, and the merge transaction.
- `backend/src/features/cart/cart.service.js` — cart operations, ownership-safe item behavior, pure merge decisions, integer-cent serialization, and normalized cart errors.
- `backend/src/features/cart/cart.routes.js` — the five durable `/cart` routes using injected service and ownership dependencies.
- `backend/src/routes/api/index.js` — mounts the cart router and wires the real owner derivation and merge service into auth.
- `backend/src/routes/api/practice.routes.js` — removes the process-global in-memory cart state and legacy `/cart` handlers; updates the route listing to the durable contract.
- `backend/test/cart.service.test.js` — HMAC/user precedence, merge clamping, no-write empty reads, cents arithmetic, MySQL BIT handling, deterministic transactional behavior, rollback, and release coverage.
- `backend/test/cart.routes.test.js` — anonymous lifecycle, cross-session isolation, stock conflicts, authenticated ownership, validation, CSRF, and response-contract coverage through Supertest agents.
- `.superpowers/sdd/2026-08-17-authenticated-commerce/task-5-report.md` — this report.

`backend/src/features/auth/auth.routes.js` did not require an edit: Task 4 had already added the correct injectable `deriveGuestKey(req)` call before regeneration and `mergeGuestCart({ guestKey, userId })` call after regeneration. Task 5 replaced both live no-op dependencies in `backend/src/routes/api/index.js`.

## Exact API response model

All successful cart endpoints return the same envelope:

```js
{
  data: {
    id: number | null,
    items: [
      {
        id: number,
        productId: number,
        name: string,
        image: string | null,
        quantity: number,
        stock: number,
        unitPrice: number,
        subtotal: number,
      },
    ],
    summary: {
      itemCount: number,
      quantity: number,
      subtotal: number,
    },
  },
}
```

Endpoint behavior:

| Endpoint | Input | Success |
| --- | --- | --- |
| `GET /api/cart` | none | `200` with `{ data: cart }` |
| `POST /api/cart/items` | `{ productId, quantity }` | `201` with `{ data: cart }`; an existing product quantity is incremented |
| `PATCH /api/cart/items/:itemId` | `{ quantity }` | `200` with `{ data: cart }`; quantity is replaced |
| `DELETE /api/cart/items/:itemId` | none | `200` with `{ data: cart }` |
| `DELETE /api/cart` | none | `200` with `{ data: cart }` |

An absent cart is exactly:

```js
{
  id: null,
  items: [],
  summary: { itemCount: 0, quantity: 0, subtotal: 0 },
}
```

Validation failures use the existing `400 VALIDATION_ERROR` response. An unowned/missing line uses `404 CART_ITEM_NOT_FOUND`. Inactive, unavailable, or insufficient-stock products use:

```js
{
  message: "Requested quantity is unavailable",
  code: "INSUFFICIENT_STOCK",
}
```

with status `409`.

`unitPrice`, each line `subtotal`, and the summary `subtotal` cross JSON as numbers. Effective price is converted to integer cents before multiplication or accumulation; conversion back to money happens only at serialization.

## Ownership and transaction decisions

- Guest ownership is `HMAC-SHA-256(SESSION_SECRET, req.sessionID)`, encoded as 64 lowercase hex characters. Raw session identifiers are never stored in cart ownership fields.
- `ownerFromRequest` chooses `{ type: "user", userId }` whenever valid `session.auth.userId` exists, even though authenticated requests also have a session ID. Otherwise it returns `{ type: "guest", guestKey }`.
- Routes never accept a user ID. Strict request schemas reject one supplied in a body, and no user ID exists in a cart URL.
- Reading an absent cart returns the empty model and does not call cart creation.
- Cart creation uses `INSERT ... ON DUPLICATE KEY UPDATE cart_id = LAST_INSERT_ID(cart_id)` against the unique owner keys.
- Line writes use `INSERT ... ON DUPLICATE KEY UPDATE` against unique `(cart_id, product_id)`.
- Add checks the combined desired quantity; patch checks the replacement quantity. The product query requires `product_status = 1`, `product_stock = b'1'`, and `product_stock_qty >= requested quantity`.
- Guest merging acquires one connection and begins one transaction. It locks matching carts ordered by ascending `cart_id`, locks their lines by ascending cart/product IDs, and locks the referenced products by ascending `product_id` before any cart-item write.
- Merge combines guest and customer quantities, clamps to current stock, omits inactive/out-of-stock/missing products, creates the user cart if absent, upserts retained quantities, removes unavailable user lines in the merge set, deletes the guest cart, and commits.
- MySQL BIT values are accepted as `Buffer`, `Uint8Array`, boolean, number, bigint, or the common string forms before product availability is evaluated.
- Every error after connection acquisition attempts rollback, preserves the original error if rollback also fails, and always releases the connection. Successful/no-op paths commit and release.
- The legacy `commerce.routes.js` `/users/:userId/cart` endpoints remain unmounted. The conflicting in-memory practice cart handlers were removed.

## TDD and verification evidence

### RED

Command:

```bash
cd /home/amb/Desktop/node/shop-blog/backend
npm test -- test/cart.service.test.js test/cart.routes.test.js
```

Result before implementation: exit `1`; both test files failed with `ERR_MODULE_NOT_FOUND` for `src/features/cart/cart.owner.js`, confirming the new contract was not already implemented.

### GREEN focused verification

Final command:

```bash
npm test -- test/cart.service.test.js test/cart.routes.test.js
```

Result: exit `0`; 11 tests, 11 passed, 0 failed, duration 283 ms.

### Full backend verification

Final command:

```bash
npm test
```

Result: exit `0`; 40 tests, 40 passed, 0 failed, duration 1.847 s. The two printed `Server error` traces are intentional assertions in the existing generic-error and failed-auth-merge tests; both tests passed.

### Syntax verification

Command:

```bash
for file in src/features/cart/cart.schemas.js src/features/cart/cart.owner.js src/features/cart/cart.repository.js src/features/cart/cart.service.js src/features/cart/cart.routes.js src/routes/api/index.js src/routes/api/practice.routes.js test/cart.service.test.js test/cart.routes.test.js; do node --check "$file" || exit 1; done
```

Result: exit `0`; all nine touched JavaScript files passed Node syntax checking.

## Self-review

- Re-read every Task 5 requirement against the implementation.
- Confirmed the exact design envelope `{ data: { id, items, summary } }` and one consistent cart response for all mutations.
- Confirmed summary `itemCount` counts lines while `quantity` sums line quantities.
- Confirmed price multiplication and aggregation happen only in integer cents.
- Confirmed empty reads do not insert.
- Confirmed authenticated ownership takes precedence and neither URL nor body can select a user cart.
- Confirmed all mutation paths scope line reads/deletes to the resolved cart ID.
- Confirmed cart creation and item writes use the required upsert forms.
- Confirmed product availability SQL contains all three required predicates.
- Confirmed merge lock ordering is explicit and all transaction exits release the connection.
- Confirmed the auth live wiring has no `deriveGuestKeyNoop` or `mergeGuestCartNoop` left.
- Confirmed the unmounted legacy user-scoped commerce router was not introduced into the application router.
- Mutation-check review: removing user-first ownership, HMAC, stock clamping, cents conversion, no-write empty behavior, cart scoping, commit, rollback, or release would fail at least one focused test.

## Concerns

- Per the task's isolation requirement, route and merge tests use injected memory/fake repositories and do not mutate the live database. No destructive live-database cart smoke test was run in this task.
- There is no Git metadata in this project, so a diff/commit-based handoff is unavailable; this report lists all touched files explicitly.

## Fix Round 1

### Status and changes

Completed all three concurrency review findings.

- `backend/src/features/cart/cart.repository.js` now owns add-item read/modify/write in one connection transaction. Cart upsert serializes concurrent requests for one owner, the unique cart/product line is read with `FOR UPDATE`, the stock-qualified product row is read with `FOR UPDATE`, and the absolute item upsert occurs only after the locked desired quantity passes stock validation. Unavailable stock rolls the transaction back and returns the existing `INSUFFICIENT_STOCK` contract through the service. Every success, conflict, and error path releases the connection; thrown errors retain rollback behavior.
- `backend/src/features/cart/cart.service.js` now delegates add atomically to `repository.addItem(owner, productId, incrementBy)` and preserves the existing response/error model.
- Guest merge first resolves candidate IDs without taking locks through the optimizer-dependent owner `OR` scan. It sorts existing IDs numerically and locks each cart explicitly with `WHERE cart_id = ? FOR UPDATE` in ascending primary-key order.
- When the user cart is absent, merge locks the already-existing guest cart, runs the unique owner upsert to serialize user-cart creation, explicitly locks/re-reads the resulting user cart, and only then locks/re-reads both carts' lines. A second simultaneous first-time merge therefore waits on the user cart and observes quantities committed by the first before combining.
- `backend/test/cart.routes.test.js` updated its injected memory repository to the atomic add interface without introducing live database access.

### Covering tests

- `simultaneous adds atomically preserve both increments` starts two repository adds for one owner/product against a serialized transaction fake and proves both increments survive as quantity `2`, with two commits and two releases. The fake accepts item/product reads only when they contain `FOR UPDATE`.
- `simultaneous first-time merges re-read the serialized user cart` starts two guest merges together, forces both to initially observe no user cart, serializes their unique user-cart creation, and proves the overlapping quantities finish as `2 + 3 = 5`. It also proves the explicit primary-key lock sequences are `[1, 3]` and `[2, 3]`.
- `guest merge locks deterministically, handles MySQL BIT buffers, and commits` supplies resolved carts in descending ID order (`12`, `8`) and requires explicit primary-key lock calls in ascending order (`8`, `12`) before line/product locks.

### TDD evidence

RED command:

```bash
npm test -- test/cart.service.test.js
```

RED result: exit `1`; 9 tests ran, 6 passed and 3 failed for the intended reasons:

- deterministic merge lacked `lock-cart:8` and `lock-cart:12` events;
- `repository.addItem` did not exist;
- simultaneous first-time merges produced quantity `3` instead of `5`.

GREEN focused command:

```bash
npm test -- test/cart.service.test.js test/cart.routes.test.js
```

Result: exit `0`; 13 tests, 13 passed, 0 failed, duration 305 ms.

Full backend command:

```bash
npm test
```

Result: exit `0`; 42 tests, 42 passed, 0 failed, duration 1.890 s. The printed generic-error and failed-auth-merge traces remain intentional passing-test output.

Syntax command:

```bash
for file in src/features/cart/cart.repository.js src/features/cart/cart.service.js test/cart.service.test.js test/cart.routes.test.js; do node --check "$file" || exit 1; done
```

Result: exit `0`; all four files touched in Fix Round 1 passed Node syntax checking.

### Fix Round 1 self-review and concerns

- Verified cart creation/upsert is inside the same transaction as line and product locks for add; there is no service-level quantity snapshot left.
- Verified the stock predicates remain exactly `product_status = 1`, `product_stock = b'1'`, and `product_stock_qty >= desired quantity`.
- Verified merge line collection occurs only after the final user cart has been created/resolved and locked.
- Verified explicit cart lock calls use sorted primary-key IDs; the test fixture intentionally returns IDs in reverse order.
- Verified concurrent existing-user merges also serialize on the shared user-cart primary-key lock, while concurrent first-time merges serialize on the unique user-owner upsert before line collection.
- Existing API responses, ownership resolution, CSRF behavior, integer-cent totals, BIT handling, and rollback/release behavior remain unchanged.
- No live database mutation was used for the concurrency tests; the transaction interleavings are deterministic injected fakes.
