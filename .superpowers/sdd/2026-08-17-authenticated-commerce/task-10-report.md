# Task 10 Report: Checkout and customer orders

## Status

Complete. Added strict checkout/order Zod contracts, API/query modules, a server-total checkout form, order list/detail pages, and authenticated route guards.

## Behavior

- Checkout validates the backend field bounds and submits only shipping fields, optional notes, and `cash_on_delivery`.
- Cart totals are read-only server data; shipping and tax display as zero.
- Success replaces the cart cache with the empty model, invalidates order lists, and opens the created order.
- Order cards show date, line count, total, order status, and shipping status.
- Order detail shows stored shipping data, payment label, statuses, and item price snapshots.
- `/checkout`, `/orders`, and `/orders/:orderId` redirect guests to login with the current internal URL.
- Invalid order IDs are rejected before the detail query mounts; owned 404s use a neutral message.

## Verification

- Focused checkout/order/router suite: 4 files, 19 tests passed.
- Full frontend suite: 24 files, 87 tests passed.
- `npm run lint`: passed.
- `npm run build`: passed; route tree regenerated with `/orders/$orderId`.

## Self-review

No card fields, client totals, or user identifiers enter checkout requests. Query ownership remains session-derived. No open Task 10 defects were found.
