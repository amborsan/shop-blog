### Task 4: Implement the session authentication contract

**Files:**
- Create: `backend/src/features/auth/auth.schemas.js`
- Create: `backend/src/features/auth/auth.repository.js`
- Create: `backend/src/features/auth/auth.service.js`
- Create: `backend/src/features/auth/auth.routes.js`
- Create: `backend/test/auth.service.test.js`
- Create: `backend/test/auth.routes.test.js`
- Modify: `backend/src/routes/api/index.js`

**Interfaces:**
- Consumes: CSRF/session middleware and `mergeGuestCart({ guestKey, userId, connection? })` from Task 5; inject a no-op merge in route tests until Task 5 exists.
- Produces: `GET /auth/session`, `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`.
- Produces: `publicUser(row)` and `sessionPayload(req, user)`.

- [ ] **Step 1: Write failing schema and service tests**

Assert registration trims names, lowercases email, accepts 8–72 character passwords, and rejects missing names. Assert login accepts an email or username and always returns `{ code: "INVALID_CREDENTIALS" }` for a missing account, inactive account, malformed legacy hash, or wrong bcrypt password.

```js
assert.deepEqual(registerInput.parse(validInput).email, "student@example.com");
await assert.rejects(() => authenticate({ login: "missing", password: "password" }), {
  code: "INVALID_CREDENTIALS",
});
```

- [ ] **Step 2: Write failing Supertest route contracts**

Use an injected in-memory repository and Supertest agent to assert:

- session response creates a CSRF token and returns `authenticated: false`;
- registration returns 201, never returns a password/hash, and sets authenticated identity;
- registration and login regenerate the session and call guest merge once;
- duplicate username/email returns 409;
- logout returns 204 and the next session response is anonymous.

- [ ] **Step 3: Run the focused tests and confirm failure**

Run: `npm test -- test/auth.service.test.js test/auth.routes.test.js`

Expected: FAIL for missing auth modules.

- [ ] **Step 4: Implement schemas, repository, service, and routes**

Use these Zod fields:

```js
const name = z.string().trim().min(1).max(80);
const username = z.string().trim().min(3).max(120).regex(/^[a-zA-Z0-9_.-]+$/);
const email = z.string().trim().toLowerCase().email().max(120);
const password = z.string().min(8).max(72);
```

Registration inserts `first_name`, `last_name`, `user_name`, `user_email`, bcrypt hash at cost 12, `user_state = 1`, `user_group_id = 5`, and timestamps. Registration and login both capture the old guest key, regenerate the session, assign only `userId`, rotate CSRF, merge the guest cart, and save the session. Login looks up username or lowercase email, verifies bcrypt format before compare, and updates `last_login`.

- [ ] **Step 5: Mount only the new authenticated contract**

Mount auth routes in `backend/src/routes/api/index.js`. Do not mount legacy `/users/:userId/*` commerce routes. Keep active public practice product/content endpoints until their later normalization.

- [ ] **Step 6: Run auth and complete backend tests**

Run:

```bash
npm test -- test/auth.service.test.js test/auth.routes.test.js
npm test
```

Expected: all tests PASS.

---
