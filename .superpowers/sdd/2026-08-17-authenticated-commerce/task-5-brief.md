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
