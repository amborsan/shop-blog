### Task 1: Create a testable Express application boundary

**Files:**
- Create: `backend/src/app.js`
- Create: `backend/src/http/errors.js`
- Create: `backend/src/http/validation.js`
- Modify: `backend/src/server.js`
- Modify: `backend/package.json`
- Create: `backend/test/app.test.js`

**Interfaces:**
- Produces: `createApp({ apiRouter, sessionMiddleware }) => Express`.
- Produces: `npm test` running `node --test --test-concurrency=1`.

- [ ] **Step 1: Install runtime and test dependencies**

Run:

```bash
cd /home/amb/Desktop/node/shop-blog/backend
npm install express-session express-mysql-session zod
npm install --save-dev supertest
```

Expected: `package.json` and `package-lock.json` contain the four packages without removing existing dependencies.

- [ ] **Step 2: Write the failing application tests**

Create `backend/test/app.test.js` with tests that construct the app without opening a port:

```js
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { createApp } from "../src/app.js";

const apiRouter = express.Router().get("/probe", (_req, res) => res.json({ ok: true }));
const sessionMiddleware = (req, _res, next) => {
  req.session = {};
  next();
};

test("mounts injected API routes", async () => {
  const response = await request(createApp({ apiRouter, sessionMiddleware })).get("/api/probe");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { ok: true });
});

test("returns the normalized 404 response", async () => {
  const response = await request(createApp({ apiRouter, sessionMiddleware })).get("/missing");
  assert.equal(response.status, 404);
  assert.deepEqual(response.body, { message: "Route not found", code: "NOT_FOUND" });
});

test("does not expose internal error details", async () => {
  const failingRouter = express.Router().get("/fail", () => {
    throw new Error("private SQL text");
  });
  const response = await request(createApp({ apiRouter: failingRouter, sessionMiddleware })).get("/api/fail");
  assert.equal(response.status, 500);
  assert.deepEqual(response.body, { message: "Internal server error", code: "INTERNAL_ERROR" });
});
```

- [ ] **Step 3: Verify the test fails for the missing application factory**

Run: `npm test`

Expected: FAIL because `backend/src/app.js` does not exist.

- [ ] **Step 4: Extract the application factory and test script**

Implement middleware order in `createApp`: CORS allowlist, JSON parser, injected session middleware, static uploads, root health response, `/api`, 404, then error middleware. `AppError` carries `status`, `code`, `message`, and optional `fieldErrors`; `parseInput(schema, value)` converts Zod issues into field-keyed messages. The error middleware serializes expected `AppError` fields and logs unexpected errors while returning only `INTERNAL_ERROR`. Change `server.js` to create dependencies, call `createApp`, and listen. Set scripts to:

```json
{
  "test": "node --test --test-concurrency=1",
  "test:watch": "node --test --watch --test-concurrency=1"
}
```

- [ ] **Step 5: Run the focused test**

Run: `npm test -- test/app.test.js`

Expected: both tests PASS and the process exits without leaving a server running.

---
