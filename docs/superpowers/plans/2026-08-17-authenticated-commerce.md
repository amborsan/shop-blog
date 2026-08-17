# Authenticated Commerce Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build secure session authentication, durable guest and customer carts, transactional checkout, customer orders, and role-protected admin access across MySQL, Express, and React.

**Architecture:** Express owns identity through MySQL-backed cookie sessions and derives all resource ownership from the session. New normalized cart tables support both hashed guest ownership and user ownership; login merges them, while checkout locks inventory and creates orders atomically. React consumes validated contracts through Axios and TanStack Query, with Zod at form and response boundaries.

**Tech Stack:** MySQL 8, Express 5, MySQL2, express-session, express-mysql-session, bcrypt, Zod, Node test runner, Supertest, React 19, TypeScript 6, TanStack Router, TanStack Query, Axios, Tailwind CSS 4, DaisyUI 5, Vitest, Testing Library.

## Global Constraints

- Keep the legacy `cart` table unchanged as an archive during this slice.
- Preserve all existing users, orders, and order items.
- Cookie name is `shop.sid`; use `httpOnly`, `sameSite: "lax"`, production-only `secure`, and a seven-day maximum age.
- React never submits a user identifier to select a cart, order, profile, or admin identity.
- State-changing requests require the current session's CSRF token in `X-CSRF-Token`.
- Passwords require 8–72 characters and use bcrypt cost 12.
- Cart and order arithmetic uses integer cents inside services.
- Checkout supports only `cash_on_delivery`; shipping, tax, and discount are zero.
- Admin access allows only `ADMIN` and `SHOP-MANAGER` user groups.
- Do not store or request payment-card data.
- Use normalized errors shaped as `{ message, code?, fieldErrors? }`.
- Neither project is a Git repository; skip commit commands unless the owner initializes version control.

---

## File structure

Backend responsibilities:

- `backend/src/app.js`: application factory and middleware order; no listening side effect.
- `backend/src/server.js`: environment loading, dependency construction, and `listen` only.
- `backend/src/config/session.js`: MySQL session store and cookie options.
- `backend/src/db/migrate.js`: ordered migration runner.
- `backend/migrations/001_authenticated_commerce.sql`: additive session/cart schema.
- `backend/src/http/errors.js`: typed application errors and normalized JSON serialization.
- `backend/src/http/validation.js`: Zod request parsing and field-error mapping.
- `backend/src/middleware/auth.js`: authenticated-user and group guards.
- `backend/src/middleware/csrf.js`: session token creation and mutation validation.
- `backend/src/features/auth/*`: auth validation, persistence/service logic, routes.
- `backend/src/features/cart/*`: owner derivation, cart persistence/service logic, routes.
- `backend/src/features/orders/*`: checkout transaction, owned order reads, routes.
- `backend/test/*`: route and pure-service tests.

Frontend responsibilities:

- `frontend/src/features/auth/*`: session contract, queries, forms, account controls.
- `frontend/src/features/cart/*`: cart contract, mutations, badge, cart page, add button.
- `frontend/src/features/checkout/*`: checkout form contract and page.
- `frontend/src/features/orders/*`: owned order contracts and pages.
- `frontend/src/lib/api/http.ts`: credential and CSRF transport behavior.
- `frontend/src/routes/*`: route validation and access policy.

---

### Task 1: Create a testable Express application boundary

**Files:**
- Create: `backend/src/app.js`
- Create: `backend/src/http/errors.js`
- Create: `backend/src/http/validation.js`
- Modify: `backend/src/server.js`
- Modify: `backend/package.json`
- Create: `backend/test/app.test.js`

**Interfaces:**
- Produces: `createApp({ apiRouter, sessionMiddleware }) => Express`.
- Produces: `npm test` running `node --test --test-concurrency=1`.

- [ ] **Step 1: Install runtime and test dependencies**

Run:

```bash
cd /home/amb/Desktop/node/shop-blog/backend
npm install express-session express-mysql-session zod
npm install --save-dev supertest
```

Expected: `package.json` and `package-lock.json` contain the four packages without removing existing dependencies.

- [ ] **Step 2: Write the failing application tests**

Create `backend/test/app.test.js` with tests that construct the app without opening a port:

```js
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { createApp } from "../src/app.js";

const apiRouter = express.Router().get("/probe", (_req, res) => res.json({ ok: true }));
const sessionMiddleware = (req, _res, next) => {
  req.session = {};
  next();
};

test("mounts injected API routes", async () => {
  const response = await request(createApp({ apiRouter, sessionMiddleware })).get("/api/probe");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { ok: true });
});

test("returns the normalized 404 response", async () => {
  const response = await request(createApp({ apiRouter, sessionMiddleware })).get("/missing");
  assert.equal(response.status, 404);
  assert.deepEqual(response.body, { message: "Route not found", code: "NOT_FOUND" });
});

test("does not expose internal error details", async () => {
  const failingRouter = express.Router().get("/fail", () => {
    throw new Error("private SQL text");
  });
  const response = await request(createApp({ apiRouter: failingRouter, sessionMiddleware })).get("/api/fail");
  assert.equal(response.status, 500);
  assert.deepEqual(response.body, { message: "Internal server error", code: "INTERNAL_ERROR" });
});
```

- [ ] **Step 3: Verify the test fails for the missing application factory**

Run: `npm test`

Expected: FAIL because `backend/src/app.js` does not exist.

- [ ] **Step 4: Extract the application factory and test script**

Implement middleware order in `createApp`: CORS allowlist, JSON parser, injected session middleware, static uploads, root health response, `/api`, 404, then error middleware. `AppError` carries `status`, `code`, `message`, and optional `fieldErrors`; `parseInput(schema, value)` converts Zod issues into field-keyed messages. The error middleware serializes expected `AppError` fields and logs unexpected errors while returning only `INTERNAL_ERROR`. Change `server.js` to create dependencies, call `createApp`, and listen. Set scripts to:

```json
{
  "test": "node --test --test-concurrency=1",
  "test:watch": "node --test --watch --test-concurrency=1"
}
```

- [ ] **Step 5: Run the focused test**

Run: `npm test -- test/app.test.js`

Expected: both tests PASS and the process exits without leaving a server running.

---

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

### Task 3: Establish sessions, CSRF, and authorization middleware

**Files:**
- Create: `backend/src/config/session.js`
- Create: `backend/src/middleware/csrf.js`
- Create: `backend/src/middleware/auth.js`
- Create: `backend/test/security-middleware.test.js`
- Modify: `backend/src/server.js`

**Interfaces:**
- Produces: `createSessionMiddleware({ pool, secret, isProduction })`.
- Produces: `ensureCsrfToken`, `requireCsrf`, `requireAuthenticated`, and `requireGroups(...groupNames)`.
- Session identity shape: `req.session.auth = { userId: number }`.

- [ ] **Step 1: Write failing middleware tests**

Cover these exact outcomes using small Express probes:

```js
assert.equal((await mutate({ session: {}, header: undefined })).status, 403);
assert.equal((await mutate({ session: { csrfToken: "known" }, header: "wrong" })).status, 403);
assert.equal((await mutate({ session: { csrfToken: "known" }, header: "known" })).status, 204);
assert.equal((await authenticatedProbe({ session: {} })).status, 401);
assert.equal((await authenticatedProbe({ session: { auth: { userId: 4 } } })).status, 204);
```

Also assert group authorization reloads the current user group from an injected repository and returns 403 for `CUSTOMER` but 204 for `ADMIN`.

- [ ] **Step 2: Verify focused tests fail**

Run: `npm test -- test/security-middleware.test.js`

Expected: FAIL for missing modules.

- [ ] **Step 3: Implement the session store and cookie contract**

Use `express-mysql-session` with `createDatabaseTable: false`, table name `sessions`, cleanup enabled, and the existing MySQL pool. Configure `express-session` with:

```js
{
  name: "shop.sid",
  secret,
  store,
  resave: false,
  saveUninitialized: false,
  rolling: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
}
```

- [ ] **Step 4: Implement CSRF and auth guards**

Generate tokens with `randomBytes(32).toString("hex")`. `GET /auth/session` calls `ensureCsrfToken`, which creates and stores the token when absent. Compare supplied and stored tokens using equal-length buffers and `timingSafeEqual`. Exempt `GET`, `HEAD`, and `OPTIONS`; every other `/api` request returns 403 unless both the stored token and matching header exist. `requireGroups` queries `users JOIN user_groups`, requires `user_state = 1`, attaches the safe user to `req.currentUser`, and compares uppercase group names.

- [ ] **Step 5: Run focused and full backend tests**

Run:

```bash
npm test -- test/security-middleware.test.js
npm test
```

Expected: all tests PASS.

---

### Task 4: Implement the session authentication contract

**Files:**
- Create: `backend/src/features/auth/auth.schemas.js`
- Create: `backend/src/features/auth/auth.repository.js`
- Create: `backend/src/features/auth/auth.service.js`
- Create: `backend/src/features/auth/auth.routes.js`
- Create: `backend/test/auth.service.test.js`
- Create: `backend/test/auth.routes.test.js`
- Modify: `backend/src/routes/api/index.js`

**Interfaces:**
- Consumes: CSRF/session middleware and `mergeGuestCart({ guestKey, userId, connection? })` from Task 5; inject a no-op merge in route tests until Task 5 exists.
- Produces: `GET /auth/session`, `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`.
- Produces: `publicUser(row)` and `sessionPayload(req, user)`.

- [ ] **Step 1: Write failing schema and service tests**

Assert registration trims names, lowercases email, accepts 8–72 character passwords, and rejects missing names. Assert login accepts an email or username and always returns `{ code: "INVALID_CREDENTIALS" }` for a missing account, inactive account, malformed legacy hash, or wrong bcrypt password.

```js
assert.deepEqual(registerInput.parse(validInput).email, "student@example.com");
await assert.rejects(() => authenticate({ login: "missing", password: "password" }), {
  code: "INVALID_CREDENTIALS",
});
```

- [ ] **Step 2: Write failing Supertest route contracts**

Use an injected in-memory repository and Supertest agent to assert:

- session response creates a CSRF token and returns `authenticated: false`;
- registration returns 201, never returns a password/hash, and sets authenticated identity;
- registration and login regenerate the session and call guest merge once;
- duplicate username/email returns 409;
- logout returns 204 and the next session response is anonymous.

- [ ] **Step 3: Run the focused tests and confirm failure**

Run: `npm test -- test/auth.service.test.js test/auth.routes.test.js`

Expected: FAIL for missing auth modules.

- [ ] **Step 4: Implement schemas, repository, service, and routes**

Use these Zod fields:

```js
const name = z.string().trim().min(1).max(80);
const username = z.string().trim().min(3).max(120).regex(/^[a-zA-Z0-9_.-]+$/);
const email = z.string().trim().toLowerCase().email().max(120);
const password = z.string().min(8).max(72);
```

Registration inserts `first_name`, `last_name`, `user_name`, `user_email`, bcrypt hash at cost 12, `user_state = 1`, `user_group_id = 5`, and timestamps. Registration and login both capture the old guest key, regenerate the session, assign only `userId`, rotate CSRF, merge the guest cart, and save the session. Login looks up username or lowercase email, verifies bcrypt format before compare, and updates `last_login`.

- [ ] **Step 5: Mount only the new authenticated contract**

Mount auth routes in `backend/src/routes/api/index.js`. Do not mount legacy `/users/:userId/*` commerce routes. Keep active public practice product/content endpoints until their later normalization.

- [ ] **Step 6: Run auth and complete backend tests**

Run:

```bash
npm test -- test/auth.service.test.js test/auth.routes.test.js
npm test
```

Expected: all tests PASS.

---

### Task 5: Implement guest/customer cart ownership and merging

**Files:**
- Create: `backend/src/features/cart/cart.schemas.js`
- Create: `backend/src/features/cart/cart.owner.js`
- Create: `backend/src/features/cart/cart.repository.js`
- Create: `backend/src/features/cart/cart.service.js`
- Create: `backend/src/features/cart/cart.routes.js`
- Create: `backend/test/cart.service.test.js`
- Create: `backend/test/cart.routes.test.js`
- Modify: `backend/src/routes/api/index.js`
- Modify: `backend/src/features/auth/auth.routes.js`

**Interfaces:**
- Produces: `ownerFromRequest(req) => { type: "user", userId } | { type: "guest", guestKey }`.
- Produces: `mergeGuestCart({ guestKey, userId })`.
- Produces: `GET /cart`, `POST /cart/items`, `PATCH /cart/items/:itemId`, `DELETE /cart/items/:itemId`, `DELETE /cart`.

- [ ] **Step 1: Write failing owner and merge tests**

Hash guest ownership with HMAC-SHA-256 and `SESSION_SECRET`; never store the raw session ID. Test merge decisions with these fixtures:

```js
const guest = [{ productId: 1, quantity: 3 }, { productId: 2, quantity: 2 }];
const customer = [{ productId: 1, quantity: 4 }];
const stock = new Map([[1, 5], [2, 0]]);
assert.deepEqual(mergeLines({ guest, customer, stock }), [{ productId: 1, quantity: 5 }]);
```

Assert an authenticated request always resolves to the user owner even when it also has a session identifier.

- [ ] **Step 2: Write failing route contract tests**

Test anonymous list/add/update/remove/clear using one Supertest agent, a second agent's inability to mutate the first cart, stock conflicts returning status 409 and code `INSUFFICIENT_STOCK`, and an authenticated agent resolving through its user ID without any user ID in URL or body.

- [ ] **Step 3: Verify focused tests fail**

Run: `npm test -- test/cart.service.test.js test/cart.routes.test.js`

Expected: FAIL for missing cart modules.

- [ ] **Step 4: Implement repository and cart service**

Repository queries use `INSERT ... ON DUPLICATE KEY UPDATE` for cart creation and the unique `(cart_id, product_id)` key for line upsert. Product checks require `product_status = 1`, `product_stock = b'1'`, and `product_stock_qty >= requested quantity`. Serialize lines as:

```js
{
  id: Number(row.cart_item_id),
  productId: Number(row.product_id),
  name: row.product_name,
  image: row.product_img,
  quantity: Number(row.quantity),
  stock: Number(row.product_stock_qty),
  unitPrice: centsToMoney(unitPriceCents),
  subtotal: centsToMoney(unitPriceCents * Number(row.quantity)),
}
```

Summary is `{ itemCount, quantity, subtotal }`, where `quantity` is the sum of line quantities. Reading an absent cart returns `id: null`, empty items, and zero summary without inserting rows.

- [ ] **Step 5: Implement transactional guest merge**

Inside one connection transaction: lock guest and user carts in ascending `cart_id` order, lock referenced product rows, create the customer cart if absent, upsert clamped available quantities, delete the guest cart, and commit. Roll back and release on every thrown error.

- [ ] **Step 6: Mount routes and connect authentication merge**

Mount cart routes at `/cart`. Replace the auth test no-op with the real `mergeGuestCart` dependency in application wiring.

- [ ] **Step 7: Run cart and backend tests**

Run:

```bash
npm test -- test/cart.service.test.js test/cart.routes.test.js
npm test
```

Expected: all tests PASS.

---

### Task 6: Implement transactional checkout and owned order reads

**Files:**
- Create: `backend/src/features/orders/order.schemas.js`
- Create: `backend/src/features/orders/order.repository.js`
- Create: `backend/src/features/orders/order.service.js`
- Create: `backend/src/features/orders/order.routes.js`
- Create: `backend/test/order.service.test.js`
- Create: `backend/test/order.routes.test.js`
- Modify: `backend/src/routes/api/index.js`

**Interfaces:**
- Consumes: `requireAuthenticated`, CSRF middleware, `getEffectivePrice`, `carts`, `cart_items`, `orders`, and `order_items`.
- Produces: `POST /checkout`, `GET /orders`, and `GET /orders/:orderId`.
- Produces: `checkout({ userId, input }) => { orderId, subtotal, total, itemCount }`.

- [ ] **Step 1: Write failing money and transaction-decision tests**

Test integer cents conversion and totals:

```js
assert.equal(moneyToCents("19.99"), 1999);
assert.equal(centsToMoney(1999), 19.99);
assert.equal(totalLines([{ unitPriceCents: 1999, quantity: 3 }]), 5997);
```

With a fake transactional repository, assert checkout rejects empty carts, rejects stock changes with `{ status: 409, code: "INSUFFICIENT_STOCK" }`, decrements each product once, writes the effective price snapshot to `order_items`, deletes the cart only after inserts, commits on success, and rolls back on failure.

- [ ] **Step 2: Write failing route ownership tests**

Assert guest checkout/list/detail return 401; customer checkout accepts only `cash_on_delivery`; client fields such as `orderTotal`, `shippingCost`, and `taxAmount` are rejected with status 400 by the strict Zod schema; order detail returns 404 when `orders.uid` differs from the current session user.

- [ ] **Step 3: Verify focused tests fail**

Run: `npm test -- test/order.service.test.js test/order.routes.test.js`

Expected: FAIL for missing order modules.

- [ ] **Step 4: Implement the strict checkout schema**

Use:

```js
z.object({
  shippingName: z.string().trim().min(2).max(120),
  shippingAddress: z.string().trim().min(5).max(255),
  shippingCity: z.string().trim().min(2).max(100),
  shippingCountry: z.string().trim().min(2).max(100),
  shippingZipcode: z.string().trim().min(2).max(20),
  paymentMethod: z.literal("cash_on_delivery"),
  notes: z.string().trim().max(2000).optional(),
}).strict();
```

- [ ] **Step 5: Implement checkout in one database transaction**

Select the user's cart and product rows with `FOR UPDATE`, ordered by `product_id`. Require active/in-stock products and sufficient quantity. Calculate effective unit price in cents. Insert `orders` with zero shipping/tax/discount and `pending` statuses, bulk insert `order_items`, decrement each product with `WHERE product_stock_qty >= ?`, delete the cart, then commit. Any zero-row decrement throws a stock conflict and rolls back.

- [ ] **Step 6: Implement owned order list and detail queries**

List returns `id`, `total`, `paymentMethod`, `orderStatus`, `shippingStatus`, `createdAt`, and `itemCount`. Detail selects `WHERE o.id = ? AND o.uid = ?` and returns shipping fields plus item snapshots joined to current product name/image. Never return another customer's existence through a distinct status.

- [ ] **Step 7: Mount routes and run backend verification**

Run:

```bash
npm test -- test/order.service.test.js test/order.routes.test.js
npm test
npm run db:verify
```

Expected: all tests and schema verification PASS.

---

### Task 7: Add frontend credential, CSRF, and authentication data layers

**Files:**
- Modify: `frontend/src/lib/api/http.ts`
- Create: `frontend/src/features/auth/auth.schemas.ts`
- Create: `frontend/src/features/auth/auth.api.ts`
- Create: `frontend/src/features/auth/auth.queries.ts`
- Create: `frontend/src/features/auth/auth.schemas.test.ts`
- Modify: `frontend/src/app/AppProviders.tsx`

**Interfaces:**
- Produces: `Session`, `SessionUser`, `getSession`, `login`, `register`, `logout`, `sessionQueryOptions`, and `useSession`.
- Produces: `setCsrfToken(token: string | null)` used only by the HTTP transport.

- [ ] **Step 1: Write failing session schema tests**

Test exact guest and authenticated fixtures, including rejection when a password/hash appears in a user object:

```ts
expect(sessionResponseSchema.parse(guest).data.authenticated).toBe(false);
expect(sessionResponseSchema.parse(customer).data.user?.groupName).toBe("CUSTOMER");
expect(() => sessionResponseSchema.parse(leakedPasswordFixture)).toThrow();
```

- [ ] **Step 2: Verify the schema test fails**

Run: `npm test -- --run src/features/auth/auth.schemas.test.ts`

Expected: FAIL because the auth schema does not exist.

- [ ] **Step 3: Implement the validated data layer**

Set Axios `withCredentials: true`. Keep the current CSRF token in module scope and add it only for `POST`, `PUT`, `PATCH`, and `DELETE`. Parse every auth response with Zod. Define query keys:

```ts
export const authKeys = { session: ["auth", "session"] as const };
```

`sessionQueryOptions` uses `staleTime: 60_000` and `retry: false`. Its query function calls `setCsrfToken` only after successful parsing. Successful register/login responses also install their rotated token immediately; successful logout clears it before invalidating the session query.

- [ ] **Step 4: Warm the current session in the provider tree**

Add a small `SessionBootstrap` below `QueryClientProvider` that calls `useQuery(sessionQueryOptions())` so direct visits initialize cookie and CSRF state. Login, registration, cart, and checkout mutation controls remain disabled until this query succeeds; a bootstrap failure renders a retryable application-level alert.

- [ ] **Step 5: Run focused tests, frontend typecheck, and build**

Run:

```bash
npm test -- --run src/features/auth/auth.schemas.test.ts
npm run build
```

Expected: test and build PASS.

---

### Task 8: Build authentication forms, account controls, and admin route guard

**Files:**
- Create: `frontend/src/features/auth/LoginPage.tsx`
- Create: `frontend/src/features/auth/RegisterPage.tsx`
- Create: `frontend/src/features/auth/AccountControls.tsx`
- Create: `frontend/src/features/auth/LoginPage.test.tsx`
- Create: `frontend/src/features/auth/RegisterPage.test.tsx`
- Modify: `frontend/src/routes/_public/login.tsx`
- Modify: `frontend/src/routes/_public/register.tsx`
- Modify: `frontend/src/routes/_admin/route.tsx`
- Modify: `frontend/src/components/layout/PublicLayout.tsx`
- Modify: `frontend/src/components/layout/AdminLayout.tsx`
- Modify: `frontend/src/app/navigation.ts`

**Interfaces:**
- Consumes: auth query/mutations from Task 7.
- Produces: validated login/register pages, session-aware header, logout, and protected `/admin` layout.

- [ ] **Step 1: Write failing form behavior tests**

Test that invalid registration prevents HTTP submission and displays field messages; valid login calls the mutation with `{ login, password }`; a 401 response displays the generic API message; successful login invalidates `authKeys.session` and navigates to the validated `redirect` search value or `/`.

- [ ] **Step 2: Verify focused tests fail**

Run: `npm test -- --run src/features/auth/LoginPage.test.tsx src/features/auth/RegisterPage.test.tsx`

Expected: FAIL because page components do not exist.

- [ ] **Step 3: Implement forms with Zod and accessible controls**

Registration fields are first name, last name, username, email, password, and password confirmation; confirmation is frontend-only and must match. Login fields are login and password. Use DaisyUI `fieldset`, `input`, `label`, `alert`, and pending `button` states. Never persist passwords in browser storage or query cache.

- [ ] **Step 4: Make the public layout session-aware**

Guests see Sign in and Create account. Authenticated users see their first name, Orders, and Sign out. Render Admin only for `ADMIN` or `SHOP-MANAGER`. Preserve the Cart destination for all users.

- [ ] **Step 5: Guard the admin route before rendering its layout**

Use `beforeLoad` with router context `queryClient.ensureQueryData(sessionQueryOptions())`. Redirect anonymous users:

```ts
throw redirect({ to: "/login", search: { redirect: location.href } });
```

For authenticated users outside the allowed groups, render a forbidden component. Update root route/router context types to provide `queryClient` and pass it from `RouterProvider` creation.

- [ ] **Step 6: Run auth UI tests and full frontend checks**

Run:

```bash
npm test -- --run src/features/auth
npm run lint
npm run build
```

Expected: tests, lint, and build PASS.

---

### Task 9: Build the frontend cart flow and product integration

**Files:**
- Create: `frontend/src/features/cart/cart.schemas.ts`
- Create: `frontend/src/features/cart/cart.api.ts`
- Create: `frontend/src/features/cart/cart.queries.ts`
- Create: `frontend/src/features/cart/CartPage.tsx`
- Create: `frontend/src/features/cart/CartBadge.tsx`
- Create: `frontend/src/features/cart/cart.schemas.test.ts`
- Create: `frontend/src/features/cart/CartPage.test.tsx`
- Modify: `frontend/src/features/products/ProductDetailPage.tsx`
- Modify: `frontend/src/features/products/ProductDetailPage.test.tsx`
- Modify: `frontend/src/routes/_public/cart.tsx`
- Modify: `frontend/src/components/layout/PublicLayout.tsx`

**Interfaces:**
- Produces: `cartKeys.current`, `cartQueryOptions`, add/update/remove/clear mutations, `CartPage`, and `CartBadge`.
- Cart model: `{ id: number | null; items: CartItem[]; summary: { itemCount; quantity; subtotal } }`.

- [ ] **Step 1: Write failing schema and component tests**

Parse a cart containing two lines and assert two-decimal money values. Prime Query Client data and test quantity replacement, remove confirmation, clear confirmation, empty state, checkout link, and error alert. Extend product detail test to assert Add to cart calls `{ productId: 42, quantity: 1 }` and displays success.

- [ ] **Step 2: Verify focused tests fail**

Run: `npm test -- --run src/features/cart src/features/products/ProductDetailPage.test.tsx`

Expected: FAIL because cart modules and enabled product mutation do not exist.

- [ ] **Step 3: Implement schemas, API calls, and cache rules**

All mutation functions parse returned carts. On success, write the returned cart directly to `cartKeys.current`; on checkout later, remove it and set the empty model. Map status 409 with code `INSUFFICIENT_STOCK` to its API message.

- [ ] **Step 4: Implement the cart page and badge**

Rows show product image/name, current unit price, bounded numeric quantity, subtotal, and Remove. Summary shows total quantity and subtotal. Disable controls per pending item. Empty state links to `/shop`. Badge renders the total quantity and remains visually stable at zero.

- [ ] **Step 5: Enable Add to cart on product detail**

Use the selected stock-bounded quantity, disable while pending, announce success with `role="status"`, announce failures with `role="alert"`, and keep the selected quantity after a retryable failure.

- [ ] **Step 6: Run cart tests and frontend verification**

Run:

```bash
npm test -- --run src/features/cart src/features/products/ProductDetailPage.test.tsx
npm run lint
npm run build
```

Expected: tests, lint, and build PASS.

---

### Task 10: Build protected checkout and customer order pages

**Files:**
- Create: `frontend/src/features/checkout/checkout.schemas.ts`
- Create: `frontend/src/features/checkout/checkout.api.ts`
- Create: `frontend/src/features/checkout/CheckoutPage.tsx`
- Create: `frontend/src/features/checkout/CheckoutPage.test.tsx`
- Create: `frontend/src/features/orders/order.schemas.ts`
- Create: `frontend/src/features/orders/orders.api.ts`
- Create: `frontend/src/features/orders/orders.queries.ts`
- Create: `frontend/src/features/orders/OrdersPage.tsx`
- Create: `frontend/src/features/orders/OrderDetailPage.tsx`
- Create: `frontend/src/features/orders/order.schemas.test.ts`
- Create: `frontend/src/features/orders/OrderDetailPage.test.tsx`
- Create: `frontend/src/routes/_public/checkout.tsx`
- Create: `frontend/src/routes/_public/orders.tsx`
- Create: `frontend/src/routes/_public/orders.$orderId.tsx`

**Interfaces:**
- Consumes: authenticated session, current cart, CSRF transport, and backend order contract.
- Produces: protected `/checkout`, `/orders`, and `/orders/:orderId` routes.

- [ ] **Step 1: Write failing checkout and order tests**

Assert checkout rejects missing shipping fields before mutation, submits only the strict request fields, shows cash on delivery as the sole payment choice, redirects anonymous users to login, and navigates successful checkout to `/orders/:orderId`. Assert order schemas reject another shape, order detail renders shipping/status/items, and an owned 404 produces a neutral not-found message.

- [ ] **Step 2: Verify focused tests fail**

Run: `npm test -- --run src/features/checkout src/features/orders`

Expected: FAIL because checkout and order modules do not exist.

- [ ] **Step 3: Implement checkout form and mutation behavior**

Use the same field bounds as the backend schema. Show the server-derived cart subtotal and a zero shipping/tax summary. Disable submission for an empty cart or pending session. After success, set the current cart cache to empty, invalidate order lists, and navigate to the returned order ID.

- [ ] **Step 4: Implement order schemas, queries, and pages**

Use query keys:

```ts
export const orderKeys = {
  all: ["orders"] as const,
  list: ["orders", "list"] as const,
  detail: (id: number) => ["orders", "detail", id] as const,
};
```

Order list cards show date, item count, total, order status, and shipping status. Detail shows the stored shipping address, payment label, totals, and item price snapshots.

- [ ] **Step 5: Add authenticated route guards**

Both checkout and order route groups call `ensureQueryData(sessionQueryOptions())`; guests redirect to login with the current URL. Validate `orderId` as a positive integer before requesting data.

- [ ] **Step 6: Run focused and complete frontend verification**

Run:

```bash
npm test -- --run src/features/checkout src/features/orders
npm test -- --run
npm run lint
npm run build
```

Expected: all tests, lint, and build PASS.

---

### Task 11: Run a disposable live commerce smoke test and update documentation

**Files:**
- Create: `backend/scripts/smoke-authenticated-commerce.js`
- Modify: `backend/README.md`
- Modify: `frontend/README.md`
- Modify: project root `README.md` if present

**Interfaces:**
- Produces: `npm run smoke:commerce` that cleans up only records it creates.
- Produces: setup and endpoint documentation matching the implemented contracts.

- [ ] **Step 1: Implement a self-cleaning live smoke script**

The script creates a uniquely named CUSTOMER through HTTP, captures cookies and CSRF token, selects one active product with stock at least 2, adds one unit as a guest before registration, confirms the merged authenticated cart, checks out with cash on delivery, reads the created order, verifies stock decreased by one, logs out, and confirms order access is 401.

Use a `try/finally` cleanup that deletes only the generated order (cascading its items), generated carts/sessions, and generated user by their captured IDs/email; restore the chosen product quantity to its captured pre-test value. Refuse cleanup unless the generated email begins with `codex-smoke-`.

- [ ] **Step 2: Add the script command and run it**

Add:

```json
{
  "smoke:commerce": "node scripts/smoke-authenticated-commerce.js"
}
```

Run: `npm run smoke:commerce`

Expected: each HTTP assertion prints PASS, cleanup prints the exact generated IDs, and the process exits zero.

- [ ] **Step 3: Document setup and security behavior**

Document `npm run db:migrate`, required environment names, backend/frontend dev commands, cookie/CORS requirements, API endpoints, cash-on-delivery limitation, admin groups, and the fact that the legacy `cart` table remains archived.

- [ ] **Step 4: Run final verification from clean processes**

Run:

```bash
cd /home/amb/Desktop/node/shop-blog/backend
npm test
npm run db:verify
npm run smoke:commerce
node --check src/server.js

cd /home/amb/Desktop/node/shop-blog/frontend
npm test -- --run
npm run lint
npm run build
```

Expected: every command exits zero; the smoke script restores its product stock and leaves no generated user, cart, order, or session records.

- [ ] **Step 5: Record the next migration boundary**

Update the migration roadmap so the next slice is admin CRUD using the authorization foundation, followed by wishlist/profile/password-reset work. State that removing the archived legacy `cart` table requires a separate reviewed migration.
