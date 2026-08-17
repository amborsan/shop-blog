# Public Content Discovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace category, brand, blog, and article placeholders with validated API-backed discovery views.

**Architecture:** The active practice API gains normalized brand reads and brand filtering while retaining its React-friendly response model. Frontend catalog metadata and blog modules each own Zod contracts, Axios functions, TanStack Query options, and view components; routes own URL validation and navigation.

**Tech Stack:** Express 5, MySQL2, React 19, TypeScript, TanStack Router, TanStack Query, Axios, Zod, Tailwind CSS 4, DaisyUI 5, Vitest, Testing Library.

## Global Constraints

- Keep the existing normalized API response naming convention.
- Category cards navigate to `/shop?category=<slug>` and brand cards navigate to `/shop?brand=<slug>`.
- Product brand filtering must support brand slug, name, or numeric identifier.
- Blog listing preserves image, date, views, title, excerpt, and read-more behavior.
- Article details preserve featured image, publication metadata, categories, and content without executing stored HTML.

---

### Task 1: Normalize brand discovery in the active API

**Files:**
- Modify: `backend/src/routes/api/practice.routes.js`
- Test: one-off live HTTP assertions against `GET /api/brands` and `GET /api/products?brand=<slug>`.

**Interfaces:**
- Produces: `{ data: Brand[] }` at `/api/brands` and a `brand` query parameter at `/api/products`.

- [ ] Run a failing HTTP assertion proving `/api/brands` currently returns 404.
- [ ] Add a normalized brand mapper and read route with product counts.
- [ ] Add the brand condition to the existing product count/list queries.
- [ ] Restart the API and verify both live HTTP assertions pass.

### Task 2: Category and brand contracts and views

**Files:**
- Create: `frontend/src/features/catalog/catalog.schemas.ts`
- Create: `frontend/src/features/catalog/catalog.api.ts`
- Create: `frontend/src/features/catalog/catalog.queries.ts`
- Create: `frontend/src/features/catalog/CategoriesPage.tsx`
- Create: `frontend/src/features/catalog/BrandsPage.tsx`
- Test: `frontend/src/features/catalog/catalog.schemas.test.ts`
- Modify: `frontend/src/features/products/product.schemas.ts`
- Modify: `frontend/src/features/products/ProductCatalogPage.tsx`

**Interfaces:**
- Produces: validated `Category` and `Brand` lists and URL-linked card grids.

- [ ] Write failing literal-fixture tests for normalized category and brand responses.
- [ ] Implement strict Zod schemas, Axios functions, and query options.
- [ ] Implement shared loading/error/empty grid states and resource cards.
- [ ] Extend validated product search and filter form with `brand`.
- [ ] Verify the focused tests pass.

### Task 3: Blog contracts and views

**Files:**
- Create: `frontend/src/features/blog/blog.schemas.ts`
- Create: `frontend/src/features/blog/blog.api.ts`
- Create: `frontend/src/features/blog/blog.queries.ts`
- Create: `frontend/src/features/blog/BlogPage.tsx`
- Create: `frontend/src/features/blog/PostPage.tsx`
- Test: `frontend/src/features/blog/blog.schemas.test.ts`
- Test: `frontend/src/features/blog/PostPage.test.tsx`

**Interfaces:**
- Produces: validated paginated posts, slug detail queries, cards, pagination, and article rendering.

- [ ] Write failing schema tests for list and article fixtures.
- [ ] Implement Zod schemas, Axios functions, and query options.
- [ ] Write a failing primed-query article component test.
- [ ] Implement blog loading/error/empty/list/pagination and article loading/error/content states.
- [ ] Verify the focused tests pass.

### Task 4: Route integration and full verification

**Files:**
- Modify: `frontend/src/routes/_public/categories.tsx`
- Modify: `frontend/src/routes/_public/brands.tsx`
- Modify: `frontend/src/routes/_public/blog.tsx`
- Modify: `frontend/src/routes/_public/blog.$slug.tsx`
- Modify: `frontend/README.md`

**Interfaces:**
- Produces: complete `/categories`, `/brands`, `/blog`, and `/blog/:slug` public flows.

- [ ] Replace placeholder route components and validate blog pagination.
- [ ] Update migration documentation.
- [ ] Run all frontend tests, lint, build, backend syntax check, CORS assertion, and live content API requests with zero failures.
