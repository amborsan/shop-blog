# React Shop and Admin Foundation Design

## Objective

Replace the unrelated business-management Vite starter with a React 19 frontend that reproduces the useful public shop/blog and admin-management behavior from the EJS application. The extracted Express API in `backend` remains the data boundary.

## Scope and delivery order

The migration is delivered in working vertical slices:

1. Frontend foundation and route shells.
2. Public catalog and blog reading flows.
3. Cart, checkout, account, and authentication flows.
4. Admin dashboard and CRUD flows for products, categories, brands, posts, and post categories.
5. Orders, users, uploads, and secondary administration views.

The first slice removes Clerk and business-management concepts, establishes the two application layouts, and gives every supported destination a stable TanStack Router URL. It does not pretend that an unimplemented screen is complete; later data slices replace explicit overview placeholders.

## Architecture

- TanStack Router owns URL state, nested public/admin layouts, not-found behavior, and route-level loading.
- TanStack Query owns all server state and cache invalidation.
- A single Axios instance targets `VITE_API_URL`, defaulting to `http://localhost:3000/api`.
- Zod validates API responses at the network boundary and form input before mutations.
- Local React state is limited to ephemeral UI state. Redux, React Router, Clerk, Framer Motion, OGL, and TanStack Form are removed because the requested foundation does not need them.
- Tailwind CSS 4 and DaisyUI 5 provide styling and themes.

## Public application

The public layout preserves the old information architecture: Home, Shop, Brands, Categories, Blog, Cart, and Account. The migration includes shop search/filter/pagination, product details, brand/category browsing, blog lists and article pages, cart and checkout, login/register, and order history.

## Admin application

The admin layout preserves the useful management sections exposed by the extracted API: dashboard, products, shop categories, brands, orders, posts, post categories, and users. Product and content resources receive list, create, detail, edit, and delete flows where the API supports them. Old sidebar links without an extracted API are not carried forward as fake features.

## Data and error handling

API modules expose typed functions rather than Axios calls inside components. Zod parsing failures and HTTP failures become a normalized application error with a user-facing message. Lists distinguish loading, empty, error, and populated states. Mutations invalidate only related query keys and use confirmation before destructive actions.

## Testing

Vitest and Testing Library cover navigation behavior, layout boundaries, schema parsing, query option construction, form validation, and user-visible mutation outcomes. Tests exercise real components and schemas; HTTP is replaced only at the network boundary.

## Constraints discovered during inventory

- The frontend currently fails to compile because it imports Clerk without declaring it.
- Its Axios base URL points to port 3001 and omits `/api`; the backend defaults to port 3000.
- The backend contains comprehensive route modules, but `src/routes/api/index.js` currently mounts only `practice.routes.js`. Data-driven admin and authenticated commerce slices will require activating and securing the appropriate extracted routes.
- Neither project is currently a Git repository, so migration checkpoints cannot be committed until version control is initialized by the owner.
