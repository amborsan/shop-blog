# Task 1 Report

## Status

DONE

## Files changed

- `backend/package.json`
- `backend/package-lock.json`
- `backend/src/app.js`
- `backend/src/http/errors.js`
- `backend/src/http/validation.js`
- `backend/src/server.js`
- `backend/test/app.test.js`

## Implementation summary

- Installed `express-session`, `express-mysql-session`, `zod`, and the `supertest` development dependency without removing existing packages.
- Added an injectable `createApp({ apiRouter, sessionMiddleware })` Express boundary. It preserves the existing health and upload endpoints, mounts the injected API router, and applies the requested middleware ordering.
- Added `AppError` and Zod `parseInput` helpers. Validation failures normalize to a 400 `VALIDATION_ERROR` response with field-keyed messages.
- Normalized unknown-route responses to `{ message: "Route not found", code: "NOT_FOUND" }` and unexpected-error responses to `{ message: "Internal server error", code: "INTERNAL_ERROR" }`, logging the latter server-side.
- Refactored `server.js` to construct the dependencies, create the app, and listen; its temporary no-op session middleware is the intentional injection seam for Task 3's MySQL-backed implementation.
- Configured `npm test` and `npm run test:watch` with the Node test runner and single-test concurrency.

## Tests and commands run

- `npm install express-session express-mysql-session zod` — passed; installed the required runtime dependencies.
- `npm install --save-dev supertest` — passed; installed the required test dependency.
- `node --test --test-concurrency=1 test/app.test.js` — failed as expected during the red phase: `ERR_MODULE_NOT_FOUND` for `src/app.js`.
- `npm test -- test/app.test.js` — passed: 3/3 tests passed; no server was left listening.
- `npm test` — passed: 3/3 tests passed.
- `node --check src/app.js && node --check src/http/errors.js && node --check src/http/validation.js && node --check src/server.js` — passed.
- `npm ls express-session express-mysql-session zod supertest --depth=0` — passed and reported all four required packages.
- `npm pkg get scripts` — confirmed the required `test` and `test:watch` values.

## Self-review findings

- The exported factory does not listen on a port, so it is safe for Supertest injection.
- Middleware order matches the task brief: CORS, JSON parsing, injected session, uploads, health route, API router, 404, then error handling.
- The generic error response does not serialize a thrown error's message or stack; the intentional test's private SQL text appears only in server-side logging.
- No authentication, cart, checkout, order, database migration, CSRF, or authorization behavior was added beyond the requested boundary and validation/error helpers.

## Concerns

- `npm install` reported one pre-existing-or-transitive high-severity audit finding; no `npm audit fix` was run because it could change dependencies outside this task's scope.
