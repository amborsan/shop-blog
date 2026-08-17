# Task 7 Implementation Report

## Status

Completed. The frontend now has a strict, validated authentication/session boundary, a credentialed Axios transport with in-memory CSRF handling, TanStack Query session/mutation helpers, and a provider-level session bootstrap gate.

No Git repository was initialized and no commit was created.

## Files changed

- `frontend/src/lib/api/http.ts` — enables cookie credentials; owns the private CSRF token and request interceptor.
- `frontend/src/lib/api/http.test.ts` — covers credentials and safe/mutation CSRF header behavior.
- `frontend/src/features/auth/auth.schemas.ts` — strict session-safe-user and auth-input schemas plus exported types.
- `frontend/src/features/auth/auth.schemas.test.ts` — guest/authenticated, leaked-secret, and state-consistency schema coverage.
- `frontend/src/features/auth/auth.api.ts` — validated `getSession`, `login`, `register`, and `logout` requests.
- `frontend/src/features/auth/auth.queries.ts` — session key/options, session hook, and login/register/logout mutation hooks.
- `frontend/src/app/AppProviders.tsx` — direct `useQuery(sessionQueryOptions())` bootstrap that blocks descendants until success and offers retry on failure.
- `frontend/src/app/AppProviders.test.tsx` — pending, retryable error, and success bootstrap behavior.
- `.superpowers/sdd/2026-08-17-authenticated-commerce/task-7-report.md` — this report.

`npm run build` also refreshes the existing generated `frontend/dist/` output; it is not an authored source change for this task.

## Types and contracts

- `SessionUser` contains only `id`, `username`, `email`, `firstName`, `lastName`, `groupId`, and `groupName`. Its Zod object is strict, so password/hash or any other unknown user field is rejected.
- `Session` is a discriminated union: a guest is exactly `{ authenticated: false, user: null, csrfToken }`; an authenticated session is exactly `{ authenticated: true, user: SessionUser, csrfToken }`.
- `getSession`, `login`, and `register` parse the full `{ data: Session }` response before returning it. Login/registration immediately install the returned rotated CSRF token. Successful `logout` clears it.
- `setCsrfToken(token: string | null)` is exposed only from the HTTP transport. The Axios interceptor uses `AxiosHeaders.set` for `POST`, `PUT`, `PATCH`, and `DELETE` only; GET/HEAD/OPTIONS never receive the token.
- `authKeys.session` is `['auth', 'session']`. `sessionQueryOptions()` has `staleTime: 60_000` and `retry: false`, and installs CSRF only after `getSession` has successfully parsed the response.
- `useSession`, `useLogin`, `useRegister`, and `useLogout` retain the session query as the source of server state. Login/register update the session cache; logout clears the token before its successful mutation invalidates the session key.
- `SessionBootstrap` is rendered under `QueryClientProvider`; it renders no descendants while pending or failed. Failure is an application-level alert with a retry button, so future login/registration/cart/checkout mutation controls cannot render before bootstrap succeeds.

## TDD evidence

1. `npm test -- --run src/features/auth/auth.schemas.test.ts` — red (exit 1): expected missing `./auth.schemas` import, then green (4/4).
2. `npm test -- --run src/lib/api/http.test.ts` — red (exit 1): `withCredentials` was undefined and `setCsrfToken` absent, then green (3/3).
3. `npm test -- --run src/app/AppProviders.test.tsx` — red (exit 1): children rendered with no pending state or retryable alert, then green as part of the focused suite (3/3).

## Exact verification commands and results

- `npm test -- --run src/features/auth/auth.schemas.test.ts src/lib/api/http.test.ts src/app/AppProviders.test.tsx` — exit 0; 3 files, 10 tests passed.
- `npm test -- --run` — exit 0; 15 files, 32 tests passed.
- `npm run lint` — exit 0; ESLint completed with no diagnostics.
- `npm run build` — exit 0; TypeScript project build and Vite production build completed successfully.

All commands were run from `/home/amb/Desktop/node/shop-blog/frontend` after the final source edit.

## Self-review

- Confirmed the session union cannot accept `false` with a user or `true` with `null`.
- Confirmed strict safe-user parsing rejects both `password` and `passwordHash` leaks.
- Confirmed the request interceptor preserves Axios header behavior via its public `.set` API and sends no token without an in-memory value.
- Confirmed session parsing occurs before CSRF installation, and successful credential mutations use the newly returned token immediately.
- Confirmed bootstrap pending/error states do not render descendants; retry proceeds to the real query success state.
- Confirmed existing frontend tests continue to pass.

## Concerns

- There are no open implementation concerns for this task. Future Task 8 auth forms and Tasks 9–10 mutation controls inherit the bootstrap gate because they render as `AppProviders` descendants.

## Fix Round 1 — session/auth race serialization

### Status

Completed. The previous implementation let an in-flight session query install a stale CSRF token after a successful login or registration. The controlled regression test reproduced the defect: after a login response supplied `new-token`, resolving the earlier guest session request changed a subsequent mutation request header to `old-token`.

### Changes

- `frontend/src/features/auth/auth.api.ts` now keeps direct auth API functions pure after response validation. `getSession({ signal })` passes React Query's abort signal to Axios.
- `frontend/src/features/auth/auth.queries.ts` forwards the `QueryFunctionContext` signal, does not install a CSRF token after an aborted session fetch, and cancels the session key in `onMutate` and again immediately before every auth mutation result is committed.
- Login and registration install their rotated CSRF token only in mutation success after the second cancellation, then write the matching session cache entry.
- Logout cancels session work, clears the transport token on successful mutation, then invalidates the session key. A stale pre-logout request cannot restore its prior token.
- `frontend/src/features/auth/auth.queries.test.tsx` adds the controlled old-session/login race regression. It asserts that the query receives an abort signal, the signal is aborted by login, the authenticated cache remains selected after the deferred old session resolves, and the outgoing mutation header remains `new-token`.
- `frontend/src/app/AppProviders.test.tsx` resets `setCsrfToken(null)` in both setup and teardown and asserts that the next bootstrap test begins with no residual mutation header.

### TDD/debugging evidence

- Root cause: the old session query's `setCsrfToken` side effect occurred after an untracked asynchronous `getSession()` completion; mutation `setQueryData` alone neither aborts nor serializes that query.
- Red regression command: `npm test -- --run src/features/auth/auth.queries.test.tsx` — exit 1. The controlled race expected `new-token` but received `old-token`.
- Green regression command: `npm test -- --run src/features/auth/auth.queries.test.tsx src/app/AppProviders.test.tsx` — exit 0; 2 files and 5 tests passed.

### Final verification

All final commands below were run from `/home/amb/Desktop/node/shop-blog/frontend` after the fix:

- `npm test -- --run src/features/auth/auth.schemas.test.ts src/features/auth/auth.queries.test.tsx src/lib/api/http.test.ts src/app/AppProviders.test.tsx` — exit 0; 4 files, 12 tests passed.
- `npm test -- --run` — exit 0; 16 files, 34 tests passed.
- `npm run lint` — exit 0; no diagnostics.
- `npm run build` — exit 0; TypeScript and Vite production build passed.

### Concerns

- None. The intentional post-logout session invalidation may fetch the fresh guest session and install its new server-issued guest CSRF token; this is distinct from, and protected against, a stale pre-logout response restoring the old token.

## Fix Round 2 — conclusive late-session cache assertion

### Status

Completed. This round changes only the controlled race regression assertion in `frontend/src/features/auth/auth.queries.test.tsx`.

### Change and evidence

After resolving the deferred old guest session, the test now first awaits the mutation-header probe, asserts its `X-CSRF-Token` remains `new-token`, and only then asserts the session cache still equals `authenticatedSession`. The header probe is an asynchronous settlement barrier for the deferred query work, so the cache assertion cannot complete merely because the pre-resolution cache already held the authenticated value.

The test therefore detects both paths:

- Reverting query cancellation/token coordination recreates the previously observed stale-header failure (`old-token` instead of `new-token`).
- A defect that overwrites only the cache after late settlement fails the final, post-barrier cache assertion.

### Exact verification

All commands were run from `/home/amb/Desktop/node/shop-blog/frontend` after the assertion change:

- `npm test -- --run src/features/auth/auth.queries.test.tsx` — exit 0; 1 file, 1 test passed.
- `npm test -- --run src/features/auth/auth.schemas.test.ts src/features/auth/auth.queries.test.tsx src/lib/api/http.test.ts src/app/AppProviders.test.tsx` — exit 0; 4 files, 12 tests passed.
- `npm test -- --run` — exit 0; 16 files, 34 tests passed.
- `npm run lint` — exit 0; no diagnostics.
- `npm run build` — exit 0; TypeScript and Vite production build passed.

### Concerns

- None.
