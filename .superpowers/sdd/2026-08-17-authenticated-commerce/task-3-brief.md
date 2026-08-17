### Task 3: Establish sessions, CSRF, and authorization middleware

**Files:**
- Create: `backend/src/config/session.js`
- Create: `backend/src/middleware/csrf.js`
- Create: `backend/src/middleware/auth.js`
- Create: `backend/test/security-middleware.test.js`
- Modify: `backend/src/server.js`

**Interfaces:**
- Produces: `createSessionMiddleware({ pool, secret, isProduction })`.
- Produces: `ensureCsrfToken`, `requireCsrf`, `requireAuthenticated`, and `requireGroups(...groupNames)`.
- Session identity shape: `req.session.auth = { userId: number }`.

- [ ] **Step 1: Write failing middleware tests**

Cover these exact outcomes using small Express probes:

```js
assert.equal((await mutate({ session: {}, header: undefined })).status, 403);
assert.equal((await mutate({ session: { csrfToken: "known" }, header: "wrong" })).status, 403);
assert.equal((await mutate({ session: { csrfToken: "known" }, header: "known" })).status, 204);
assert.equal((await authenticatedProbe({ session: {} })).status, 401);
assert.equal((await authenticatedProbe({ session: { auth: { userId: 4 } } })).status, 204);
```

Also assert group authorization reloads the current user group from an injected repository and returns 403 for `CUSTOMER` but 204 for `ADMIN`.

- [ ] **Step 2: Verify focused tests fail**

Run: `npm test -- test/security-middleware.test.js`

Expected: FAIL for missing modules.

- [ ] **Step 3: Implement the session store and cookie contract**

Use `express-mysql-session` with `createDatabaseTable: false`, table name `sessions`, cleanup enabled, and the existing MySQL pool. Configure `express-session` with:

```js
{
  name: "shop.sid",
  secret,
  store,
  resave: false,
  saveUninitialized: false,
  rolling: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
}
```

- [ ] **Step 4: Implement CSRF and auth guards**

Generate tokens with `randomBytes(32).toString("hex")`. `GET /auth/session` calls `ensureCsrfToken`, which creates and stores the token when absent. Compare supplied and stored tokens using equal-length buffers and `timingSafeEqual`. Exempt `GET`, `HEAD`, and `OPTIONS`; every other `/api` request returns 403 unless both the stored token and matching header exist. `requireGroups` queries `users JOIN user_groups`, requires `user_state = 1`, attaches the safe user to `req.currentUser`, and compares uppercase group names.

- [ ] **Step 5: Run focused and full backend tests**

Run:

```bash
npm test -- test/security-middleware.test.js
npm test
```

Expected: all tests PASS.

---
