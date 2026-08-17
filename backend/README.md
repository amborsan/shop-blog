# Authenticated shop and blog API

Express/MySQL API for the React storefront, including MySQL-backed sessions, CSRF protection, guest/customer carts, transactional checkout, and owned order reads. Existing practice catalog and blog reads remain available.

## Local setup

```bash
npm install
cp .env.example .env
# set the database credentials and a random SESSION_SECRET
npm run db:migrate
npm run db:verify
npm run dev
```

The API defaults to `http://localhost:3000/api`. Required environment names are `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `SESSION_SECRET`, `NODE_ENV`, `PORT`, `DB_CONNECTION_LIMIT`, and `CORS_ORIGINS`.

`CORS_ORIGINS` must list each frontend origin that may send credentialed requests. The session cookie is named `shop.sid`, is HTTP-only, uses `SameSite=Lax`, expires after seven days, and is secure only in production. Production uses one trusted proxy hop; confirm that this matches the deployment's TLS proxy topology.

## Commands

```bash
npm test
npm run db:migrate
npm run db:verify
npm run smoke:commerce
npm run dev
```

`smoke:commerce` creates a uniquely prefixed customer through HTTP, checks guest-cart merge and checkout, verifies stock and owned-order access, then removes only its generated records and restores product stock.

## Authenticated commerce endpoints

- `GET /api/auth/session`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/cart`
- `POST /api/cart/items`
- `PATCH /api/cart/items/:itemId`
- `DELETE /api/cart/items/:itemId`
- `DELETE /api/cart`
- `POST /api/checkout`
- `GET /api/orders`
- `GET /api/orders/:orderId`
- `GET /api/admin/:resource`
- `GET /api/admin/:resource/:id`
- `PATCH /api/admin/:resource/:id`
- `DELETE /api/admin/:resource/:id`

Every state-changing request requires the current session token in `X-CSRF-Token`. Checkout accepts only `cash_on_delivery`; shipping, tax, and discounts are currently zero, and card data must never be submitted. Cart, checkout, and order ownership always comes from the session. Admin authorization accepts only the exact `ADMIN` and `SHOP-MANAGER` group names.

Admin resources are allowlisted to `products`, `categories`, `brands`, `orders`, `posts`, `post-categories`, and `users`. Their list, detail, update, and delete endpoints reload the current account group. Updates accept only resource-specific editable fields; deletes reject self-deletion and records still referenced by protected dependencies. Product deletion is a hard delete: order items retain immutable name/image/price snapshots and their optional product reference becomes null.

The normalized `carts` and `cart_items` tables power current commerce. The legacy `cart` table remains unchanged as an archive and must only be removed by a separate reviewed migration.

## Public practice endpoints

- `GET /api`
- `GET /api/health`
- `GET /api/products`
- `GET /api/products/:id`
- `GET /api/categories`
- `GET /api/brands`
- `GET /api/posts`
- `GET /api/posts/:slug`

## React Fetch Examples

Use this as your API base URL:

```javascript
const API_BASE = 'http://localhost:3000/api';
```

Get products:

```javascript
const res = await fetch(`${API_BASE}/products`);
const products = await res.json();
console.log(products.data);
```

Each product looks like this:

```javascript
{
	id: 1,
	name: 'Product name',
	price: 49.99,
	category: 'Category name',
	image: 'http://localhost:3000/uploads/products/image.jpg',
	description: 'Long or short description',
	inStock: true
}
```

Each post looks like this:

```javascript
{
	id: 1,
	title: 'Post title',
	slug: 'post-title',
	excerpt: 'Short text',
	body: '',
	image: 'http://localhost:3000/uploads/posts/image.jpg',
	date: '2026-06-29T...'
}
```

Add to cart after obtaining a session and CSRF token:

```javascript
await fetch(`${API_BASE}/cart/items`, {
	method: 'POST',
	credentials: 'include',
	headers: {
		'Content-Type': 'application/json',
		'X-CSRF-Token': csrfToken,
	},
	body: JSON.stringify({ productId: 1, quantity: 2 }),
});
```

## Files To Read First

- `src/server.js` - loads dependencies and starts the HTTP server
- `src/app.js` - owns middleware order and the testable Express boundary
- `src/routes/api/index.js` - connects the API routes
- `src/features/auth`, `src/features/cart`, and `src/features/orders` - authenticated commerce contracts and services
- `src/routes/api/practice.routes.js` - public catalog/blog reads

## Migration roadmap

The remaining admin slice is create and richer resource-specific workflows such as image upload and relationship editing. Wishlist, profile, and password-reset work follows. Removing the archived legacy `cart` table is a separate migration boundary.
