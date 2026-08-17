# Admin management listing/view/edit/delete report

## Status

Complete for the requested listing, view, edit, and delete workflow across products, product categories, brands, orders, posts, post categories, and users.

## Security

- New endpoints live under `/api/admin` and reload the session user's current database group.
- Only exact `ADMIN` and `SHOP-MANAGER` groups are accepted.
- Global CSRF protection covers every update.
- Resource names, SQL identifiers, and editable fields are server allowlists; values remain parameterized.
- Deletes require confirmation in the client, retain CSRF protection, reject deletion of the current user, and return a conflict for protected records still in use.
- Order and post deletion removes their owned line items or category relationships transactionally before deleting the parent record.
- Product deletion removes the database row. Order items retain immutable product name/image/price snapshots and use an optional `ON DELETE SET NULL` product reference so historical orders remain readable.
- The old unprotected CRUD routers remain unmounted.

## Frontend

- Every management route now has a searchable, responsive data table.
- Each row has View and Edit actions.
- View displays the complete returned record.
- Edit presents resource-specific fields and replaces the cached table row with the validated server response.
- Loading, empty, error, retry, success, and pending-save states are implemented.

## Verification

- Backend: 60 tests passed.
- Frontend: 92 tests passed; lint and production build passed.
- Live read-only API verification loaded 83 products, 7 categories, 8 brands, 4 orders, 4 posts, 2 post categories, and 10 users.

## Remaining boundary

Create, image upload, post-category relationship editing, and richer order-item detail are not part of this requested management slice.
