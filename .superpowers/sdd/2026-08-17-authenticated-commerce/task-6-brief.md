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
