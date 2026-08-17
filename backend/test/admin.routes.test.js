import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import session from "express-session";
import request from "supertest";

import { createApp } from "../src/app.js";
import { createAdminRouter } from "../src/features/admin/admin.routes.js";
import { ensureCsrfToken } from "../src/middleware/csrf.js";

function fixture(groupName = "ADMIN") {
  const calls = [];
  async function query(sql, params = []) {
    const normalized = sql.replace(/\s+/g, " ").trim();
    calls.push({ sql: normalized, params });
    if (normalized.startsWith("UPDATE `products`")) return [{ affectedRows: 1 }];
    if (normalized.startsWith("DELETE FROM `products`")) return [{ affectedRows: 1 }];
    if (normalized.startsWith("DELETE FROM cart_items") || normalized.startsWith("DELETE FROM wishlist_items")) {
      return [{ affectedRows: 0 }];
    }
    if (normalized.includes("WHERE p.product_id = ?")) {
      return [[{ id: 3, name: "Updated keyboard", price: "49.99", stock: 4, status: 1 }]];
    }
    if (normalized.includes("FROM products AS p")) {
      return [[{ id: 3, name: "Keyboard", price: "49.99", stock: 4, status: 1 }]];
    }
    return [[]];
  }
  const pool = {
    query,
    async getConnection() {
      return {
        query,
        async beginTransaction() {},
        async commit() {},
        async rollback() {},
        release() {},
      };
    },
  };
  const userRepository = {
    async findActiveById(id) {
      return { id, groupName };
    },
  };
  const apiRouter = express.Router();
  apiRouter.get("/session", (req, res) => res.json({ data: { csrfToken: ensureCsrfToken(req) } }));
  apiRouter.post("/login", (req, res) => {
    req.session.auth = { userId: 7 };
    res.sendStatus(204);
  });
  apiRouter.use("/admin", createAdminRouter({ pool }));
  const app = createApp({
    apiRouter,
    userRepository,
    sessionMiddleware: session({
      secret: "admin-route-test-secret-at-least-32-characters",
      resave: false,
      saveUninitialized: false,
    }),
  });
  return { agent: request.agent(app), calls };
}

async function authenticate(agent) {
  const csrfToken = (await agent.get("/api/session")).body.data.csrfToken;
  await agent.post("/api/login").set("X-CSRF-Token", csrfToken);
  return csrfToken;
}

test("admin management endpoints require authentication and an exact admin group", async () => {
  const guest = fixture();
  assert.equal((await guest.agent.get("/api/admin/products")).status, 401);

  const customer = fixture("CUSTOMER");
  await authenticate(customer.agent);
  assert.equal((await customer.agent.get("/api/admin/products")).status, 403);

  const noncanonical = fixture("admin");
  await authenticate(noncanonical.agent);
  assert.equal((await noncanonical.agent.get("/api/admin/products")).status, 403);
});

test("an admin can list and update only allowlisted management fields", async () => {
  const { agent, calls } = fixture();
  const csrfToken = await authenticate(agent);

  const list = await agent.get("/api/admin/products");
  assert.equal(list.status, 200);
  assert.equal(list.body.data[0].name, "Keyboard");

  const rejected = await agent
    .patch("/api/admin/products/3")
    .set("X-CSRF-Token", csrfToken)
    .send({ userId: 99 });
  assert.equal(rejected.status, 400);
  assert.equal(rejected.body.code, "VALIDATION_ERROR");

  const updated = await agent
    .patch("/api/admin/products/3")
    .set("X-CSRF-Token", csrfToken)
    .send({ name: "Updated keyboard", stock: 4 });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.name, "Updated keyboard");
  const updateCall = calls.find((call) => call.sql.startsWith("UPDATE `products`"));
  assert.match(updateCall.sql, /`product_name` = \?, `product_stock_qty` = \?/);
  assert.deepEqual(updateCall.params, ["Updated keyboard", 4, 3]);
});

test("an admin can delete a record but cannot delete their signed-in user", async () => {
  const { agent, calls } = fixture();
  const csrfToken = await authenticate(agent);

  const deleted = await agent
    .delete("/api/admin/products/3")
    .set("X-CSRF-Token", csrfToken);
  assert.equal(deleted.status, 200);
  assert.deepEqual(deleted.body, { data: { id: 3 } });
  const deleteCall = calls.find((call) => call.sql.startsWith("DELETE FROM `products`"));
  assert.deepEqual(deleteCall.params, [3]);
  assert.ok(calls.some((call) => call.sql.startsWith("DELETE FROM cart_items")));
  assert.ok(calls.some((call) => call.sql.startsWith("DELETE FROM wishlist_items")));
  assert.equal(calls.some((call) => call.sql.startsWith("DELETE FROM order_items")), false);

  const selfDelete = await agent
    .delete("/api/admin/users/7")
    .set("X-CSRF-Token", csrfToken);
  assert.equal(selfDelete.status, 409);
  assert.equal(selfDelete.body.code, "SELF_DELETE_FORBIDDEN");
});
