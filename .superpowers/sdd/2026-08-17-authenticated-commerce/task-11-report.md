# Task 11 Report: Live smoke and documentation

## Status

Complete. Added `npm run smoke:commerce`, updated backend/frontend documentation, and recorded the next migration boundary.

## Smoke safety and coverage

- Starts the real app on an ephemeral loopback port and drives it through HTTP with a cookie jar and CSRF tokens.
- Selects one active stocked product, adds one guest unit, registers a uniquely prefixed customer, verifies cart merge, checks out cash on delivery, reads the owned order, verifies stock decrement, logs out, and verifies a 401.
- Cleanup refuses non-`codex-smoke-` email prefixes and scopes deletion to captured/generated user, order, cart, session, and product identifiers.
- Cleanup explicitly verifies removal of the generated user, order, order items, and sessions, plus exact product-stock restoration.
- The session store is closed so the command exits without a lingering expiration timer.

## Documentation

Documented migrations, environment names, dev/test commands, CORS/cookie/CSRF behavior, authenticated endpoints, cash-on-delivery limits, canonical admin groups, archived legacy cart status, and the admin-CRUD then wishlist/profile/password-reset roadmap.

## Live evidence

The final smoke run passed every assertion, cleaned user 17, order 24 and its items, two captured sessions, and restored product 1 stock. The command exited zero.

Final clean-process verification also passed: 57 backend tests, backend server syntax, database schema verification, 87 frontend tests, frontend lint, and the production build.
