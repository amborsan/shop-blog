# Authenticated Commerce Design

## Objective

Build the first complete customer commerce slice across the Express API, MySQL database, and React frontend: secure registration and login, durable guest carts, guest-to-customer cart merging, authenticated checkout, customer order history, and role-protected admin routes.

This is an educational project, but the implementation intentionally demonstrates production-shaped ownership, validation, session, and transaction patterns without adding payment-provider or fulfillment complexity.

## Scope

Included:

- MySQL-backed Express sessions and secure cookie configuration.
- Customer registration, login, logout, and current-session APIs.
- Anonymous and authenticated carts stored in MySQL.
- Guest-cart merging during login.
- Server-authoritative checkout with stock validation and one database transaction.
- Customer order list and order detail pages.
- Frontend authentication, cart, checkout, and order flows.
- Admin route and API authorization using existing user groups.
- Zod validation at API request and frontend response/form boundaries.
- Repeatable database migration and automated tests.

Excluded from this slice:

- Real payment processing or storage of card details.
- Coupons, calculated tax integrations, multiple shipping-rate providers, refunds, email, password reset, and email verification.
- Admin resource CRUD; this slice provides the authorization foundation and protects the existing admin shell.
- Wishlist migration.

## Architectural decision

Use `express-session` with a MySQL session store. The browser receives only an opaque session cookie; authentication identity and CSRF state remain server-side. React never submits a user identifier to select a cart, order, profile, or admin identity.

Guest carts are server-owned. The API derives a one-way owner key from the session identifier and a server secret, stores the cart under that key, and merges it into the authenticated user's cart after successful login. Checkout and order history require authentication.

JWT authentication was rejected because revocation, browser token storage, refresh rotation, and cart ownership would add complexity without improving this same-origin application. Browser-only carts were rejected because they weaken the server-ownership lesson and require a separate synchronization contract.

## Database model and migration

The migration is additive and repeatable:

- Keep the legacy `cart` table unchanged as an archive during this slice. It is currently empty and is removed only in a later cleanup migration after verification.
- Add `sessions` using the schema expected by the MySQL Express session store.
- Add `carts` with exactly one owner: nullable `user_id` or nullable `guest_key`, constrained so exactly one is present.
- Add a unique key for `user_id` and another for `guest_key`, yielding at most one active cart for an owner.
- Add `cart_items` with foreign keys to `carts` and `products`, a positive quantity constraint, and a unique `(cart_id, product_id)` key.
- Preserve all existing users, orders, and order items.
- Record applied migrations in `schema_migrations`.

Registration will require `firstName` and `lastName`, matching the existing non-null database columns rather than weakening the schema. Existing bcrypt hashes remain valid. A legacy account whose password is not bcrypt-formatted will receive the same generic invalid-credentials result as any failed login until a later password-reset feature exists.

## Session and request security

- Cookie name: `shop.sid`.
- Cookie flags: `httpOnly: true`, `sameSite: "lax"`, `secure: true` only in production, and a seven-day maximum age.
- The session secret is required outside tests and is never committed.
- Login regenerates the session identifier before attaching authenticated identity.
- Logout destroys the session and clears the cookie.
- Authentication failures do not disclose whether a username or email exists.
- State-changing requests require the CSRF token returned by the current-session endpoint in the `X-CSRF-Token` header.
- CORS remains an explicit allowlist and allows credentials.
- Passwords require 8–72 characters and are hashed with bcrypt cost 12.
- Login and registration inputs are normalized before lookup or storage; email comparison uses lowercase input.

Rate limiting is documented as a production follow-up rather than added to this local school project, where no proxy or deployment topology has been selected.

## API contracts

Every response uses JSON. Validation errors return status `400`, unauthenticated access returns `401`, insufficient role returns `403`, missing owned resources return `404`, conflicts return `409`, and stock conflicts return `409` with a stable code.

### Session and authentication

- `GET /api/auth/session` returns `{ data: { authenticated, user, csrfToken } }`. `user` is `null` for guests; otherwise it contains `id`, `username`, `email`, `firstName`, `lastName`, `groupId`, and `groupName`.
- `POST /api/auth/register` accepts `firstName`, `lastName`, `username`, `email`, and `password`, creates a CUSTOMER account, establishes a new authenticated session, merges any guest cart, and returns the session contract with status `201`.
- `POST /api/auth/login` accepts `login` and `password`, where `login` may be username or email, regenerates the session, merges the guest cart, updates `last_login`, and returns the session contract.
- `POST /api/auth/logout` destroys the session and returns status `204`.

### Cart

- `GET /api/cart` returns `{ data: { id, items, summary } }`; requesting an empty cart does not create database rows.
- `POST /api/cart/items` accepts `{ productId, quantity }` and adds or increments one product.
- `PATCH /api/cart/items/:itemId` accepts `{ quantity }` and replaces the quantity.
- `DELETE /api/cart/items/:itemId` removes one owned item.
- `DELETE /api/cart` clears the current cart.

Cart responses join the current product name, image, effective unit price, and stock. Monetary values cross the JSON boundary as two-decimal numbers, while arithmetic in services uses integer cents to avoid floating-point totals.

Adding or updating an item rejects inactive, unavailable, or insufficient-stock products. Ownership always comes from the session. Login merging combines matching products and clamps their quantity to current stock; unavailable items are omitted from the merged cart.

### Checkout and orders

- `POST /api/checkout` requires authentication and accepts only `shippingName`, `shippingAddress`, `shippingCity`, `shippingCountry`, `shippingZipcode`, `paymentMethod`, and optional `notes`.
- This slice accepts only `paymentMethod: "cash_on_delivery"`; no card data is requested or stored.
- Shipping, tax, and discount are fixed to zero for this slice. The server calculates subtotal and order total from locked product rows.
- `GET /api/orders` lists only the authenticated customer's orders.
- `GET /api/orders/:orderId` returns an order only when its `uid` matches the authenticated customer.

Checkout runs in one transaction. It locks the current cart items and product rows, rejects an empty cart or insufficient stock, inserts the order and order items, decrements product stock, deletes the cart, and commits. Any failure rolls back all changes. A repeated request after success sees an empty cart and cannot duplicate the completed order.

## Authorization

The session stores only `userId`; current role/group data is loaded from MySQL when authorization is evaluated so database role changes take effect without waiting for a new login.

- Customer routes require an active user where applicable.
- Admin APIs and `/admin` frontend routes allow group names `ADMIN` and `SHOP-MANAGER`.
- Unauthenticated frontend access redirects to `/login` with the intended URL.
- Authenticated non-admin access renders an explicit forbidden view and does not expose the admin layout.

## Frontend architecture

Feature folders own Zod schemas, Axios functions, TanStack Query options, mutations, and views:

- `features/auth` owns session state and login/register forms.
- `features/cart` owns cart data, item mutations, the cart badge, and cart page.
- `features/checkout` owns checkout validation and submission.
- `features/orders` owns customer order list and detail views.

Axios uses `withCredentials: true`. The validated current-session query seeds an in-memory CSRF token used by an Axios request interceptor for non-safe methods. TanStack Query is the single source of server state; successful mutations update or invalidate the smallest related key set.

The public header shows the cart quantity for guests and customers. It shows Sign in/Create account for guests and the customer's name, Orders, and Sign out for authenticated users. Admin navigation appears only for an allowed group.

Login and registration preserve the guest cart automatically. Product detail enables Add to cart with pending, success, stock-conflict, and error feedback. The cart page supports quantity changes, removal, clearing, empty state, and a checkout link. Checkout redirects guests to login and redirects successful purchases to the created order detail.

## Error behavior

The API returns errors shaped as `{ message, code?, fieldErrors? }`. Expected validation, ownership, authentication, and stock failures do not reach the generic 500 handler. Database errors are logged server-side without returning SQL text.

The frontend normalizes Axios and Zod errors to user-readable messages. Forms retain safe input after a failed request, disable repeated submission, associate field errors with controls, and provide a retry path for query failures.

## Testing and verification

Backend tests use Node's test runner and Supertest against an exported app factory. Route dependencies are injectable so authentication, authorization, CSRF, and response contracts can be tested without mutating the live database. Pure service tests cover cents arithmetic and guest-cart merge decisions. A migration verification command inspects the live development schema, and a focused smoke test exercises the real database with a disposable test user/cart/order that it removes afterward.

Frontend Vitest and Testing Library tests cover schema parsing, guest and authenticated headers, login/register validation, add-to-cart outcomes, cart quantity/removal behavior, protected checkout, successful checkout redirect, order ownership UI, and admin guards.

Completion requires backend tests, frontend tests, ESLint, TypeScript/Vite build, migration verification, and live API smoke checks to pass.

## Operational notes

Required backend environment variables are documented in `backend/.env.example`: database connection values, `SESSION_SECRET`, comma-separated `CORS_ORIGINS`, `NODE_ENV`, and `PORT`. Development uses separate frontend and backend processes. Production requires HTTPS for the secure cookie and a configured frontend origin.

Neither project is currently a Git repository. The implementation plan retains commit checkpoints as recommended handoff points, but they must be skipped unless the owner initializes version control.
