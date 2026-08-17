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
