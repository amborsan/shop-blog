import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import session from "express-session";
import request from "supertest";
import { createApp } from "../src/app.js";
import { AppError } from "../src/http/errors.js";
import { createOrderRouter } from "../src/features/orders/order.routes.js";
import { ensureCsrfToken } from "../src/middleware/csrf.js";

const validCheckout = {
  shippingName: "Ada Lovelace",
  shippingAddress: "12 Analytical Engine Way",
  shippingCity: "London",
  shippingCountry: "United Kingdom",
  shippingZipcode: "SW1A 1AA",
  paymentMethod: "cash_on_delivery",
  notes: "Leave with concierge",
};

function createFixture() {
  const calls = [];
  const orders = [
    {
      id: 10,
      userId: 77,
      total: 49.98,
      paymentMethod: "cash_on_delivery",
      orderStatus: "pending",
      shippingStatus: "pending",
      createdAt: "2026-08-17T08:00:00.000Z",
      itemCount: 2,
      shippingName: "Ada Lovelace",
      shippingAddress: "12 Analytical Engine Way",
      shippingCity: "London",
      shippingCountry: "United Kingdom",
      shippingZipcode: "SW1A 1AA",
      notes: null,
      items: [],
    },
    { id: 20, userId: 88, total: 12, items: [] },
  ];
  const orderService = {
    async checkout(input) {
      calls.push(["checkout", input]);
      return { orderId: 10, subtotal: 49.98, total: 49.98, itemCount: 2 };
    },
    async listOrders(userId) {
      calls.push(["list", userId]);
      return orders.filter((order) => order.userId === userId).map(({ userId: _userId, items: _items, ...order }) => order);
    },
    async getOrder(userId, orderId) {
      calls.push(["detail", userId, orderId]);
      const order = orders.find((candidate) => candidate.id === orderId && candidate.userId === userId);
      if (!order) {
        throw new AppError({
          status: 404,
          code: "ORDER_NOT_FOUND",
          message: "Order not found",
        });
      }
      const { userId: _userId, ...ownedOrder } = order;
      return ownedOrder;
    },
  };
  const apiRouter = express.Router();
  apiRouter.get("/session", (req, res) => {
    res.json({ data: { csrfToken: ensureCsrfToken(req) } });
  });
  apiRouter.post("/test-login", (req, res) => {
    req.session.auth = { userId: 77 };
    res.sendStatus(204);
  });
  apiRouter.use(createOrderRouter({ orderService }));
  const practiceRouter = express.Router();
  practiceRouter.get("/health", (_req, res) => {
    res.json({ ok: true, service: "practice-api" });
  });
  apiRouter.use(practiceRouter);
  const app = createApp({
    apiRouter,
    sessionMiddleware: session({
      name: "shop.sid",
      secret: "route-test-secret-at-least-32-characters",
      resave: false,
      saveUninitialized: false,
    }),
  });

  return { agent: request.agent(app), calls };
}

async function csrf(agent) {
  return (await agent.get("/api/session")).body.data.csrfToken;
}

async function login(agent, token) {
  await agent.post("/api/test-login").set("X-CSRF-Token", token);
}

test("checkout, order list, and order detail all require session authentication", async () => {
  const { agent, calls } = createFixture();
  const token = await csrf(agent);

  const checkout = await agent
    .post("/api/checkout")
    .set("X-CSRF-Token", token)
    .send(validCheckout);
  const list = await agent.get("/api/orders");
  const detail = await agent.get("/api/orders/10");

  for (const response of [checkout, list, detail]) {
    assert.equal(response.status, 401);
    assert.equal(response.body.code, "UNAUTHENTICATED");
  }
  assert.deepEqual(calls, []);
});

test("unauthenticated public practice endpoints remain reachable after order routes", async () => {
  const { agent, calls } = createFixture();

  const response = await agent.get("/api/health");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { ok: true, service: "practice-api" });
  assert.deepEqual(calls, []);
});

test("checkout accepts only server-authoritative cash-on-delivery input", async () => {
  const { agent, calls } = createFixture();
  const token = await csrf(agent);
  await login(agent, token);

  for (const [field, value] of [
    ["orderTotal", 0.01],
    ["shippingCost", 20],
    ["taxAmount", 10],
  ]) {
    const response = await agent
      .post("/api/checkout")
      .set("X-CSRF-Token", token)
      .send({ ...validCheckout, [field]: value });
    assert.equal(response.status, 400, field);
    assert.equal(response.body.code, "VALIDATION_ERROR", field);
  }

  const card = await agent
    .post("/api/checkout")
    .set("X-CSRF-Token", token)
    .send({ ...validCheckout, paymentMethod: "credit_card" });
  assert.equal(card.status, 400);
  assert.equal(card.body.code, "VALIDATION_ERROR");

  const response = await agent
    .post("/api/checkout")
    .set("X-CSRF-Token", token)
    .send(validCheckout);
  assert.equal(response.status, 201);
  assert.deepEqual(response.body, {
    data: { orderId: 10, subtotal: 49.98, total: 49.98, itemCount: 2 },
  });
  assert.deepEqual(calls, [["checkout", { userId: 77, input: validCheckout }]]);
});

test("order reads use the session user and conceal another customer's order", async () => {
  const { agent, calls } = createFixture();
  const token = await csrf(agent);
  await login(agent, token);

  const list = await agent.get("/api/orders");
  assert.equal(list.status, 200);
  assert.equal(list.body.data.length, 1);
  assert.equal(list.body.data[0].id, 10);

  const owned = await agent.get("/api/orders/10");
  assert.equal(owned.status, 200);
  assert.equal(owned.body.data.id, 10);

  const otherCustomer = await agent.get("/api/orders/20");
  assert.equal(otherCustomer.status, 404);
  assert.deepEqual(otherCustomer.body, {
    message: "Order not found",
    code: "ORDER_NOT_FOUND",
  });
  assert.deepEqual(calls, [
    ["list", 77],
    ["detail", 77, 10],
    ["detail", 77, 20],
  ]);
});

test("invalid order IDs are rejected before the service is called", async () => {
  const { agent, calls } = createFixture();
  const token = await csrf(agent);
  await login(agent, token);

  const response = await agent.get("/api/orders/not-an-id");

  assert.equal(response.status, 400);
  assert.equal(response.body.code, "VALIDATION_ERROR");
  assert.deepEqual(calls, []);
});
