import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";
import { createApp } from "../src/app.js";
import {
  ensureCsrfToken,
  requireCsrf,
} from "../src/middleware/csrf.js";
import {
  createAuthorizationMiddleware,
  requireAuthenticated,
  requireGroups,
} from "../src/middleware/auth.js";

function sessionProbe(session) {
  return (req, _res, next) => {
    req.session = { ...session };
    next();
  };
}

async function mutate({ session, header }) {
  const app = express();
  app.use(sessionProbe(session));
  app.post("/api/probe", requireCsrf, (_req, res) => res.sendStatus(204));

  return request(app)
    .post("/api/probe")
    .set("X-CSRF-Token", header ?? "");
}

async function authenticatedProbe({ session }) {
  const app = express();
  app.use(sessionProbe(session));
  app.get("/api/probe", requireAuthenticated, (_req, res) => res.sendStatus(204));

  return request(app).get("/api/probe");
}

test("rejects state changes without a stored CSRF token", async () => {
  assert.equal((await mutate({ session: {}, header: undefined })).status, 403);
});

test("rejects state changes with a mismatched CSRF token", async () => {
  assert.equal(
    (await mutate({ session: { csrfToken: "known" }, header: "wrong" })).status,
    403,
  );
});

test("allows state changes with a matching CSRF token", async () => {
  assert.equal(
    (await mutate({ session: { csrfToken: "known" }, header: "known" })).status,
    204,
  );
});

test("allows safe requests without a CSRF token", async () => {
  const app = express();
  app.use(sessionProbe({}));
  app.get("/api/probe", requireCsrf, (_req, res) => res.sendStatus(204));

  assert.equal((await request(app).get("/api/probe")).status, 204);
});

test("mounts CSRF protection for every non-safe API request", async () => {
  const apiRouter = express.Router().post("/mutate", (_req, res) => res.sendStatus(204));
  const app = createApp({ apiRouter, sessionMiddleware: sessionProbe({}) });

  assert.equal((await request(app).post("/api/mutate")).status, 403);
});

test("creates a 64-character CSRF token only when the session lacks one", () => {
  const req = { session: {} };
  const first = ensureCsrfToken(req);
  const second = ensureCsrfToken(req);

  assert.match(first, /^[a-f0-9]{64}$/);
  assert.equal(second, first);
  assert.equal(req.session.csrfToken, first);
});

test("rejects unauthenticated requests", async () => {
  assert.equal((await authenticatedProbe({ session: {} })).status, 401);
});

test("allows requests with a numeric authenticated user id", async () => {
  assert.equal(
    (await authenticatedProbe({ session: { auth: { userId: 4 } } })).status,
    204,
  );
});

test("reloads the user group before allowing an authorized group", async () => {
  const users = {
    async findActiveById(userId) {
      assert.equal(userId, 4);
      return {
        id: 4,
        username: "admin",
        email: "admin@example.test",
        firstName: "Ada",
        lastName: "Admin",
        groupId: 1,
        groupName: "ADMIN",
      };
    },
  };
  const { requireGroups } = createAuthorizationMiddleware({ userRepository: users });
  const app = express();
  app.use(sessionProbe({ auth: { userId: 4 } }));
  app.get("/api/probe", requireGroups("ADMIN"), (req, res) => {
    assert.equal(req.currentUser.groupName, "ADMIN");
    res.sendStatus(204);
  });

  assert.equal((await request(app).get("/api/probe")).status, 204);
});

test("denies an authenticated user outside the required group", async () => {
  const users = {
    async findActiveById() {
      return {
        id: 4,
        username: "customer",
        email: "customer@example.test",
        firstName: "Casey",
        lastName: "Customer",
        groupId: 5,
        groupName: "CUSTOMER",
      };
    },
  };
  const { requireGroups } = createAuthorizationMiddleware({ userRepository: users });
  const app = express();
  app.use(sessionProbe({ auth: { userId: 4 } }));
  app.get("/api/probe", requireGroups("ADMIN"), (_req, res) => res.sendStatus(204));

  assert.equal((await request(app).get("/api/probe")).status, 403);
});

test("does not broaden group authorization to noncanonical case variants", async () => {
  for (const groupName of ["admin", "Admin", "shop-manager", "Shop-Manager"]) {
    const users = { async findActiveById() { return { id: 4, groupName }; } };
    const apiRouter = express.Router().get(
      "/admin",
      requireGroups("ADMIN", "SHOP-MANAGER"),
      (_req, res) => res.sendStatus(204),
    );
    const app = createApp({
      apiRouter,
      sessionMiddleware: sessionProbe({ auth: { userId: 4 } }),
      userRepository: users,
    });
    const response = await request(app).get("/api/admin");

    assert.equal(response.status, 403, groupName);
    assert.equal(response.body.code, "FORBIDDEN", groupName);
  }
});

test("uses the user repository injected into the app for group authorization", async () => {
  const users = {
    async findActiveById() {
      return {
        id: 4,
        username: "admin",
        email: "admin@example.test",
        firstName: "Ada",
        lastName: "Admin",
        groupId: 1,
        groupName: "ADMIN",
      };
    },
  };
  const apiRouter = express
    .Router()
    .get("/admin", requireGroups("ADMIN"), (_req, res) => res.sendStatus(204));
  const app = createApp({
    apiRouter,
    sessionMiddleware: sessionProbe({ auth: { userId: 4 } }),
    userRepository: users,
  });

  assert.equal((await request(app).get("/api/admin")).status, 204);
});
