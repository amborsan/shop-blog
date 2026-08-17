# Task 4 report: session authentication API contract

## Status

Completed. The backend now exposes the session authentication contract, and the application wiring intentionally uses explicit no-op guest-key/cart-merge dependencies until Task 5 supplies HMAC guest ownership and transactional cart merging.

No Git repository was initialized and no commits were created.

## Files changed

- `backend/src/features/auth/auth.schemas.js` — registration and login Zod inputs.
- `backend/src/features/auth/auth.repository.js` — parameterized user insert, login lookup, and `last_login` update queries.
- `backend/src/features/auth/auth.service.js` — bcrypt registration/authentication, generic credential failures, safe-user projection, and session response serialization.
- `backend/src/features/auth/auth.routes.js` — session, registration, login, and logout routes plus the session-regeneration workflow.
- `backend/src/routes/api/index.js` — `/auth` mounting, dependency assembly, and explicit temporary Task 5 no-ops.
- `backend/test/auth.service.test.js` — schema, bcrypt, normalization, duplicate, and credential-failure contracts.
- `backend/test/auth.routes.test.js` — Supertest session lifecycle and response contracts using only in-memory users.
- `.superpowers/sdd/2026-08-17-authenticated-commerce/task-4-report.md` — this report.

## API contract

- `GET /api/auth/session`
  - Creates and persists a CSRF token when absent.
  - Returns `{ data: { authenticated, user, csrfToken } }`.
  - Anonymous sessions use `authenticated: false` and `user: null`.
  - Authenticated users are reloaded through `findActiveById(userId)` and use the existing safe current-user shape: `id`, `username`, `email`, `firstName`, `lastName`, `groupId`, and `groupName`.
- `POST /api/auth/register`
  - Accepts `firstName`, `lastName`, `username`, `email`, and `password` under API-wide CSRF protection.
  - Trims names and username, lowercases email, requires both names, and accepts passwords from 8 through 72 characters.
  - Inserts a CUSTOMER (`user_state = 1`, `user_group_id = 5`) with bcrypt cost 12 and joined/updated timestamps.
  - Returns the authenticated session payload with status 201.
  - Maps duplicate username or email errors to status 409 and code `ACCOUNT_EXISTS`.
- `POST /api/auth/login`
  - Accepts `{ login, password }`, where `login` is username or email and email lookup is lowercase.
  - Returns status 401 and code `INVALID_CREDENTIALS` with the same message for missing, inactive, malformed-hash, and wrong-password accounts.
  - Checks bcrypt hash structure before comparison and updates `last_login` only after a valid password.
  - Returns the authenticated session payload with status 200.
- `POST /api/auth/logout`
  - Requires the current CSRF token, destroys the server session, clears `shop.sid`, and returns 204.
- Registration and login both derive the old guest owner key before regeneration, regenerate the session ID, store only `auth: { userId }`, rotate CSRF, call `mergeGuestCart({ guestKey, userId })` exactly once, and explicitly save before responding.
- Passwords and hashes never cross the JSON boundary.
- The legacy user-ID commerce routers remain unmounted. Existing practice routes remain mounted, including current public product/content endpoints.

## Exact test commands and results

1. Red phase:

   `npm test -- test/auth.service.test.js test/auth.routes.test.js`

   Exit 1 as expected: both files failed with `ERR_MODULE_NOT_FOUND` for the absent auth modules (0 passing, 2 failing test files).

2. First green attempt:

   `npm test -- test/auth.service.test.js test/auth.routes.test.js`

   Exit 1: 10 passed and 1 failed. The implementation correctly rejected the route test's malformed fake bcrypt value because it contained `=`; the test fixture was corrected to use the bcrypt alphabet.

3. Focused green run after correcting the fixture:

   `npm test -- test/auth.service.test.js test/auth.routes.test.js`

   Exit 0: 11 passed, 0 failed.

4. Syntax and complete backend verification:

   `node --check src/features/auth/auth.schemas.js && node --check src/features/auth/auth.repository.js && node --check src/features/auth/auth.service.js && node --check src/features/auth/auth.routes.js && node --check src/routes/api/index.js && node --check test/auth.service.test.js && node --check test/auth.routes.test.js && npm test`

   Exit 0: every syntax check passed; the full backend suite passed 26 tests with 0 failures.

5. Read-only live-schema compatibility checks:

   `node --input-type=module -` with `SHOW COLUMNS FROM users` and a CUSTOMER group lookup.

   Exit 0: confirmed the required user columns and that group ID 5 is `CUSTOMER`.

   `node --input-type=module -` with `SHOW INDEX FROM users`.

   Exit 0: confirmed unique indexes for both `user_name` and `user_email`.

No test inserted, updated, or deleted a live user. Route tests use an in-memory repository; service tests use controlled fakes.

## Self-review

- Confirmed the Zod bounds and normalization match the task brief exactly for registration.
- Confirmed SQL uses placeholders for every user-supplied value, writes bcrypt hashes at cost 12, sets the required state/group, and updates `last_login` only after successful authentication.
- Confirmed every authentication-failure branch exposes the same status, code, and message and that malformed legacy hashes never reach `bcrypt.compare`.
- Confirmed `publicUser` is the only response projection and matches `createUserRepository({ pool }).findActiveById(userId)` rather than defining a competing user shape.
- Confirmed tests would fail if password/hash fields leaked, session regeneration or CSRF rotation were omitted, the guest key were derived after regeneration, merge were omitted/repeated, or the new session were not saved.
- Confirmed the default API router mounts `/auth` before the existing practice router and does not mount `users.routes.js` or other legacy user-ID commerce routers.
- Confirmed all database inspection during this task was read-only.

## Concerns

- Guest ownership derivation and guest-cart merging are deliberate no-ops in current application wiring. Task 5 must replace both injected no-ops with HMAC ownership derivation and the real transactional `mergeGuestCart`; until then, authentication works but no live guest cart can be transferred.
- Authentication rate limiting remains a production hardening follow-up from the accepted design and is outside Task 4 scope.

## Fix Round 1

### Findings addressed

- `loginInput` now reuses the shared 8–72-character `password` schema, preventing invalid short login passwords from reaching bcrypt.
- Authentication now executes exactly one bcrypt comparison for every lookup result. Missing, inactive, and malformed-hash accounts use a fixed valid cost-12 dummy hash, and all such cases still return the generic `INVALID_CREDENTIALS` error without updating `last_login`.
- The regenerated session does not receive `auth.userId` until guest-cart merging succeeds. Any merge or explicit-save failure removes identity, attempts to destroy the regenerated session, and then propagates the original error, so Express cannot auto-persist an authenticated failure state.

### Covering regression tests

- `login requires the shared 8-character password minimum`
- `login performs one cost-12 password comparison for hidden account failures`
- `a failed guest-cart merge cannot persist authenticated identity`

### Exact commands and results

1. Regression red run:

   `npm test -- test/auth.service.test.js test/auth.routes.test.js`

   Exit 1: 11 passed and the three new regressions failed as expected. The 7-character login password parsed successfully, missing/inactive/malformed accounts made zero password comparisons, and the session after merge failure reported `authenticated: true`.

2. Regression green run:

   `npm test -- test/auth.service.test.js test/auth.routes.test.js`

   Exit 0: 14 passed, 0 failed.

3. Syntax and full-suite verification:

   `node --check src/features/auth/auth.schemas.js && node --check src/features/auth/auth.service.js && node --check src/features/auth/auth.routes.js && node --check test/auth.service.test.js && node --check test/auth.routes.test.js && npm test`

   Exit 0: every syntax check passed; the full backend suite passed 29 tests with 0 failures.
