# Public Product Catalog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the public shop and product placeholders with searchable, paginated, API-backed product views.

**Architecture:** A product feature module owns Zod contracts, Axios functions, TanStack Query options, and focused UI components. TanStack Router owns validated catalog search parameters and product identifiers, while reusable query-state components render loading, empty, error, and success states.

**Tech Stack:** React 19, TypeScript, TanStack Router, TanStack Query, Axios, Zod, Tailwind CSS 4, DaisyUI 5, Vitest, Testing Library.

## Global Constraints

- Consume the active `GET /api/products` and `GET /api/products/:id` contracts without changing the backend.
- Validate every successful response with Zod before rendering it.
- Preserve the old EJS product card information: image, brand, name, excerpt, price, and stock.
- Preserve the old detail information: brand, name, SKU, regular/sale price, descriptions, stock, and quantity control.
- Keep cart mutation behavior out of this slice; buttons may navigate to the existing cart route but must not claim an item was added.

---

### Task 1: Product contracts and API functions

**Files:**
- Create: `frontend/src/features/products/product.schemas.ts`
- Create: `frontend/src/features/products/products.api.ts`
- Create: `frontend/src/features/products/products.queries.ts`
- Test: `frontend/src/features/products/product.schemas.test.ts`

**Interfaces:**
- Produces: `Product`, `ProductListResponse`, `ProductSearch`, `listProducts(search)`, `getProduct(id)`, `productsQueryOptions(search)`, and `productQueryOptions(id)`.

- [ ] Write schema tests with literal valid list/detail fixtures and malformed price/stock fixtures.
- [ ] Run `npm test -- --run src/features/products/product.schemas.test.ts` and verify failure because the schema module is absent.
- [ ] Implement strict product, pagination, list-response, detail-response, and search schemas.
- [ ] Implement Axios functions that parse `response.data` through those schemas.
- [ ] Implement stable query keys and query option factories.
- [ ] Re-run the focused schema tests and verify they pass.

### Task 2: Product cards and catalog states

**Files:**
- Create: `frontend/src/features/products/ProductCard.tsx`
- Create: `frontend/src/features/products/ProductGrid.tsx`
- Create: `frontend/src/features/products/ProductCatalogPage.tsx`
- Test: `frontend/src/features/products/ProductCard.test.tsx`

**Interfaces:**
- Consumes: `Product`, `productsQueryOptions(search)`.
- Produces: a product card linked to `/shop/$productId` and a catalog page driven by route search state.

- [ ] Write a failing card test asserting sale price, crossed-out regular price, brand, stock, accessible image text, and detail URL.
- [ ] Run the focused test and verify failure because `ProductCard` is absent.
- [ ] Implement the card and grid, including an image fallback and out-of-stock state.
- [ ] Implement the catalog header, search form, loading skeletons, error alert, empty state, and pagination controls.
- [ ] Re-run the focused card test and verify it passes.

### Task 3: Product detail states

**Files:**
- Create: `frontend/src/features/products/ProductDetailPage.tsx`
- Test: `frontend/src/features/products/ProductDetailPage.test.tsx`

**Interfaces:**
- Consumes: `productQueryOptions(productId)`.
- Produces: a detail view containing product metadata and a bounded quantity input.

- [ ] Write a failing component test with a primed real Query Client and a literal product fixture.
- [ ] Run the focused test and verify failure because the detail component is absent.
- [ ] Implement loading, API error, product content, sale pricing, description, stock, and bounded quantity states.
- [ ] Re-run the focused test and verify it passes.

### Task 4: Route integration and verification

**Files:**
- Modify: `frontend/src/routes/_public/shop.tsx`
- Modify: `frontend/src/routes/_public/shop.$productId.tsx`
- Modify: `frontend/README.md`
- Test: `frontend/src/features/products/productSearch.test.ts`

**Interfaces:**
- Consumes: product catalog/detail components.
- Produces: validated `?search=&category=&page=&limit=` catalog URLs and numeric detail identifiers.

- [ ] Write failing tests proving invalid page/limit values are defaulted and whitespace is removed from search/category inputs.
- [ ] Implement the Zod search parser and route validation.
- [ ] Replace both route placeholders with product feature components.
- [ ] Document the completed catalog slice.
- [ ] Run `npm test -- --run`, `npm run lint`, and `npm run build` and require zero failures.
