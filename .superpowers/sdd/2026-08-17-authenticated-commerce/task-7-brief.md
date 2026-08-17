### Task 7: Add frontend credential, CSRF, and authentication data layers

**Files:**
- Modify: `frontend/src/lib/api/http.ts`
- Create: `frontend/src/features/auth/auth.schemas.ts`
- Create: `frontend/src/features/auth/auth.api.ts`
- Create: `frontend/src/features/auth/auth.queries.ts`
- Create: `frontend/src/features/auth/auth.schemas.test.ts`
- Modify: `frontend/src/app/AppProviders.tsx`

**Interfaces:**
- Produces: `Session`, `SessionUser`, `getSession`, `login`, `register`, `logout`, `sessionQueryOptions`, and `useSession`.
- Produces: `setCsrfToken(token: string | null)` used only by the HTTP transport.

- [ ] **Step 1: Write failing session schema tests**

Test exact guest and authenticated fixtures, including rejection when a password/hash appears in a user object:

```ts
expect(sessionResponseSchema.parse(guest).data.authenticated).toBe(false);
expect(sessionResponseSchema.parse(customer).data.user?.groupName).toBe("CUSTOMER");
expect(() => sessionResponseSchema.parse(leakedPasswordFixture)).toThrow();
```

- [ ] **Step 2: Verify the schema test fails**

Run: `npm test -- --run src/features/auth/auth.schemas.test.ts`

Expected: FAIL because the auth schema does not exist.

- [ ] **Step 3: Implement the validated data layer**

Set Axios `withCredentials: true`. Keep the current CSRF token in module scope and add it only for `POST`, `PUT`, `PATCH`, and `DELETE`. Parse every auth response with Zod. Define query keys:

```ts
export const authKeys = { session: ["auth", "session"] as const };
```

`sessionQueryOptions` uses `staleTime: 60_000` and `retry: false`. Its query function calls `setCsrfToken` only after successful parsing. Successful register/login responses also install their rotated token immediately; successful logout clears it before invalidating the session query.

- [ ] **Step 4: Warm the current session in the provider tree**

Add a small `SessionBootstrap` below `QueryClientProvider` that calls `useQuery(sessionQueryOptions())` so direct visits initialize cookie and CSRF state. Login, registration, cart, and checkout mutation controls remain disabled until this query succeeds; a bootstrap failure renders a retryable application-level alert.

- [ ] **Step 5: Run focused tests, frontend typecheck, and build**

Run:

```bash
npm test -- --run src/features/auth/auth.schemas.test.ts
npm run build
```

Expected: test and build PASS.

---
