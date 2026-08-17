# Shop & Stories frontend

React frontend for the Express/MySQL shop and blog in the sibling `backend` directory. The old EJS application remains the behavioral reference while this project replaces its public and admin views with typed client-side routes.

## Run locally

Start the API:

```bash
cd ../backend
npm run dev
```

Start the frontend in another terminal:

```bash
cd ../frontend
npm run dev
```

The frontend defaults to `http://localhost:3000/api`. The backend must allow the frontend origin through `CORS_ORIGINS`, and Axios sends the session cookie with every request. Override the API URL when needed:

```dotenv
VITE_API_URL=http://localhost:3000/api
```

## Commands

```bash
npm run dev
npm test -- --run
npm run lint
npm run build
```

## Architecture

- `src/routes`: TanStack Router public and admin route trees
- `src/features`: page-level shop and admin features
- `src/components/layout`: shared public/admin layouts and view primitives
- `src/lib/api`: Axios transport, Zod response boundaries, and normalized errors
- `src/lib/query`: TanStack Query configuration and resource query keys
- `src/features/theme`: persisted light/dark document theme and shared toggle

## Authenticated commerce

- Guests and customers share the same `/cart` UI; identity and ownership are derived only from the server session.
- Registration and login merge a guest cart into the authenticated customer's cart.
- `/checkout`, `/orders`, and `/orders/:orderId` require an authenticated session and return guests to `/login` with a safe internal redirect.
- Checkout supports cash on delivery only. The UI never collects card data and never submits client-calculated totals.
- Every state-changing Axios request includes the current session CSRF token automatically.
- Admin navigation is shown only for the exact `ADMIN` and `SHOP-MANAGER` group names; the backend remains the security boundary.
- Admin resource routes provide searchable listing tables, complete record views, allowlisted edit dialogs, and confirmed deletion for products, categories, brands, orders, posts, post categories, and users.
- Order history accepts and labels legacy stored payment methods while new checkout remains restricted to cash on delivery.
- The storefront and admin workspace share a saved light/dark preference. Both layouts expose accessible hamburger navigation on mobile, including account and cart controls.

## Migration sequence

1. Application foundation and route shells — complete
2. Public product catalog and product details — complete
3. Public category, brand, and blog data — complete
4. Cart, checkout, authentication, and account orders — complete
5. Admin product, category, brand, order, post, post-category, and user listing/view/edit/delete — complete; create/upload workflows remain a separate follow-up
6. Wishlist, profile, password reset, uploads, and remaining administration

The legacy database `cart` table remains an archive. Its removal requires a separate reviewed backend migration.
