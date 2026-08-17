# React Shop Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the unrelated Vite starter with a tested React shop/blog and admin routing foundation connected to the extracted API boundary.

**Architecture:** TanStack Router provides separate public and admin layout trees. TanStack Query and a Zod-validating Axios boundary provide server state, while focused feature folders own future resource screens.

**Tech Stack:** React 19, TypeScript, Vite, TanStack Router, TanStack Query, Axios, Zod, Tailwind CSS 4, DaisyUI 5, Vitest, Testing Library.

## Global Constraints

- Use the old EJS project as a behavioral and information-architecture reference, not as production code to copy.
- Use `VITE_API_URL` with `http://localhost:3000/api` as the local default.
- Do not add Clerk, Redux, React Router, or a second server-state mechanism.
- Do not expose an admin feature without a corresponding extracted API route.
- Follow red-green-refactor for observable application behavior.

---

### Task 1: Clean package and build configuration

**Files:**
- Modify: `frontend/package.json`
- Modify: `frontend/vite.config.ts`
- Modify: `frontend/tsconfig.app.json`
- Modify: `frontend/src/index.css`
- Delete: unrelated business-management source files after the new route tree replaces them

**Interfaces:**
- Produces: `npm run test`, `npm run build`, and `npm run lint` scripts for later tasks.

- [ ] Add a Vitest script that runs the existing test environment.
- [ ] Remove dependencies that belong only to the discarded starter.
- [ ] Simplify Vite to React, Tailwind, and TanStack Router plugins.
- [ ] Configure TypeScript to include all of `src` without the invalid login glob.
- [ ] Run `npm install` to refresh the lockfile.
- [ ] Confirm the pre-replacement build failure is the missing Clerk integration.

### Task 2: Establish typed API and query foundations

**Files:**
- Create: `frontend/src/lib/api/http.ts`
- Create: `frontend/src/lib/api/errors.ts`
- Create: `frontend/src/lib/query/queryClient.ts`
- Test: `frontend/src/lib/api/errors.test.ts`

**Interfaces:**
- Produces: `http`, an Axios instance rooted at `/api`; `toAppError(error: unknown): AppError`; and `queryClient`.

- [ ] Write a failing test proving an Axios-style API message is normalized and an unknown error receives a safe fallback.
- [ ] Run the focused test and verify failure because the module does not exist.
- [ ] Implement the minimal normalized error boundary and Axios instance.
- [ ] Run the focused test and verify it passes.
- [ ] Add conservative Query Client retry and stale-time defaults.

### Task 3: Build public and admin navigation models

**Files:**
- Create: `frontend/src/app/navigation.ts`
- Test: `frontend/src/app/navigation.test.ts`

**Interfaces:**
- Produces: `publicNavigation` and `adminNavigation`, arrays of `{ label: string; to: string }`.

- [ ] Write a failing test proving the public destinations include shop/blog/cart and the admin destinations contain only API-backed management areas.
- [ ] Run the test and verify failure because the module does not exist.
- [ ] Implement the two navigation models.
- [ ] Run the test and verify it passes.

### Task 4: Replace the application bootstrap and layouts

**Files:**
- Modify: `frontend/src/main.tsx`
- Create: `frontend/src/app/router.tsx`
- Create: `frontend/src/app/AppProviders.tsx`
- Create: `frontend/src/components/layout/PublicLayout.tsx`
- Create: `frontend/src/components/layout/AdminLayout.tsx`
- Test: `frontend/src/components/layout/layouts.test.tsx`

**Interfaces:**
- Consumes: `queryClient`, `publicNavigation`, and `adminNavigation`.
- Produces: a root provider and responsive public/admin layout components accepting an outlet as `children`.

- [ ] Write failing component tests for public navigation and the separate admin sidebar.
- [ ] Run the tests and verify they fail because the layout modules do not exist.
- [ ] Implement semantic, responsive DaisyUI layouts with TanStack links.
- [ ] Run the layout tests and verify they pass.
- [ ] Replace Clerk bootstrap with Query Client and Router providers.

### Task 5: Create the route tree and first overview screens

**Files:**
- Create: `frontend/src/routes/__root.tsx`
- Create: `frontend/src/routes/_public/route.tsx`
- Create: `frontend/src/routes/_public/index.tsx`
- Create: public destination route files for shop, brands, categories, blog, cart, login, and register
- Create: `frontend/src/routes/_admin/route.tsx`
- Create: admin destination route files for dashboard, products, categories, brands, orders, posts, post categories, and users
- Create: `frontend/src/features/home/HomePage.tsx`
- Create: `frontend/src/features/admin/AdminDashboardPage.tsx`
- Test: `frontend/src/app/router.test.tsx`

**Interfaces:**
- Produces: stable public and `/admin/*` URLs and explicit overview states for later vertical slices.

- [ ] Write a failing memory-history test proving `/` renders the storefront and `/admin` renders the admin dashboard inside different navigation shells.
- [ ] Run the test and verify route modules are absent.
- [ ] Implement route layouts and focused overview components.
- [ ] Generate the TanStack route tree.
- [ ] Run route and layout tests and verify they pass.

### Task 6: Remove replaced starter files and verify the foundation

**Files:**
- Delete: `frontend/src/pages/customers`, `employees`, `tasks`, `reports`, and old Clerk login pages
- Delete: old dashboard/sidebar/navbar/background components that are no longer imported
- Delete: old context, Redux-oriented, App, and generated route artifacts replaced by Tasks 2–5
- Modify: `frontend/README.md`

**Interfaces:**
- Produces: a clean source tree documenting how to run the new frontend against the extracted backend.

- [ ] Use import search to prove each deletion target has been replaced and is unreferenced.
- [ ] Remove the obsolete files.
- [ ] Document local startup, API URL configuration, architecture, and delivery order.
- [ ] Run `npm test -- --run`, `npm run lint`, and `npm run build`.
- [ ] Resolve every frontend-owned error and warning, then repeat all three commands.
