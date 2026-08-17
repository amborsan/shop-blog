import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import session from "express-session";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createCartOwner } from "../src/features/cart/cart.owner.js";
import { createCartRouter } from "../src/features/cart/cart.routes.js";
import { createCartService } from "../src/features/cart/cart.service.js";
import { ensureCsrfToken } from "../src/middleware/csrf.js";

function ownerKey(owner) {
  return owner.type === "user" ? `user:${owner.userId}` : `guest:${owner.guestKey}`;
}

function createMemoryCartRepository() {
  let nextCartId = 1;
  let nextItemId = 1;
  const carts = new Map();
  const products = new Map([
    [1, {
      product_id: 1,
      product_name: "Keyboard",
      product_img: "keyboard.jpg",
      product_price: "25.00",
      product_sale_price: "20.00",
      product_stock_qty: 5,
    }],
    [2, {
      product_id: 2,
      product_name: "Unavailable Mouse",
      product_img: "mouse.jpg",
      product_price: "10.00",
      product_sale_price: null,
      product_stock_qty: 0,
    }],
  ]);

  function cartById(cartId) {
    return [...carts.values()].find((cart) => cart.id === cartId);
  }

  return {
    async findCart(owner) {
      return carts.get(ownerKey(owner)) ?? null;
    },
    async createCart(owner) {
      const key = ownerKey(owner);
      if (!carts.has(key)) carts.set(key, { id: nextCartId++, items: [] });
      return carts.get(key);
    },
    async listItems(cartId) {
      return cartById(cartId).items.map((item) => ({
        ...products.get(item.productId),
        cart_item_id: item.id,
        product_id: item.productId,
        quantity: item.quantity,
      }));
    },
    async findItemByProduct(cartId, productId) {
      const item = cartById(cartId).items.find((line) => line.productId === productId);
      return item ? { cart_item_id: item.id, quantity: item.quantity } : null;
    },
    async findItemById(cartId, itemId) {
      const item = cartById(cartId).items.find((line) => line.id === itemId);
      return item ? { cart_item_id: item.id, product_id: item.productId, quantity: item.quantity } : null;
    },
    async findAvailableProduct(productId, quantity) {
      const product = products.get(productId);
      return product && product.product_stock_qty >= quantity ? product : null;
    },
    async addItem(owner, productId, incrementBy) {
      let cart = await this.findCart(owner);
      const item = cart?.items.find((line) => line.productId === productId);
      const desiredQuantity = Number(item?.quantity ?? 0) + incrementBy;
      if (!await this.findAvailableProduct(productId, desiredQuantity)) return false;
      cart ??= await this.createCart(owner);
      await this.upsertItem(cart.id, productId, desiredQuantity);
      return true;
    },
    async upsertItem(cartId, productId, quantity) {
      const cart = cartById(cartId);
      const item = cart.items.find((line) => line.productId === productId);
      if (item) item.quantity = quantity;
      else cart.items.push({ id: nextItemId++, productId, quantity });
    },
    async deleteItem(cartId, itemId) {
      const cart = cartById(cartId);
      cart.items = cart.items.filter((line) => line.id !== itemId);
    },
    async clearItems(cartId) {
      cartById(cartId).items = [];
    },
    async mergeGuestCart() {},
  };
}

function createFixture() {
  const repository = createMemoryCartRepository();
  const cartService = createCartService({ repository });
  const { ownerFromRequest } = createCartOwner({
    secret: "route-test-secret-at-least-32-characters",
  });
  const apiRouter = express.Router();
  apiRouter.get("/session", (req, res) => {
    res.json({ data: { csrfToken: ensureCsrfToken(req) } });
  });
  apiRouter.post("/test-login", (req, res) => {
    req.session.auth = { userId: 77 };
    res.sendStatus(204);
  });
  apiRouter.use("/cart", createCartRouter({ cartService, ownerFromRequest }));

  const app = createApp({
    apiRouter,
    sessionMiddleware: session({
      name: "shop.sid",
      secret: "route-test-secret-at-least-32-characters",
      resave: false,
      saveUninitialized: false,
    }),
  });
  return { app, agent: request.agent(app) };
}

async function csrf(agent) {
  return (await agent.get("/api/session")).body.data.csrfToken;
}

test("one anonymous agent can list, add, update, remove, and clear its cart", async () => {
  const { agent } = createFixture();
  const token = await csrf(agent);

  const empty = await agent.get("/api/cart");
  assert.deepEqual(empty.body, {
    data: { id: null, items: [], summary: { itemCount: 0, quantity: 0, subtotal: 0 } },
  });

  const added = await agent
    .post("/api/cart/items")
    .set("X-CSRF-Token", token)
    .send({ productId: 1, quantity: 2 });
  assert.equal(added.status, 201);
  assert.deepEqual(added.body.data.summary, {
    itemCount: 1,
    quantity: 2,
    subtotal: 40,
  });
  assert.deepEqual(added.body.data.items[0], {
    id: 1,
    productId: 1,
    name: "Keyboard",
    image: "keyboard.jpg",
    quantity: 2,
    stock: 5,
    unitPrice: 20,
    subtotal: 40,
  });

  const updated = await agent
    .patch("/api/cart/items/1")
    .set("X-CSRF-Token", token)
    .send({ quantity: 3 });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.items[0].quantity, 3);

  const removed = await agent
    .delete("/api/cart/items/1")
    .set("X-CSRF-Token", token);
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.body.data.items, []);

  await agent
    .post("/api/cart/items")
    .set("X-CSRF-Token", token)
    .send({ productId: 1, quantity: 1 });
  const cleared = await agent
    .delete("/api/cart")
    .set("X-CSRF-Token", token);
  assert.equal(cleared.status, 200);
  assert.deepEqual(cleared.body.data.summary, {
    itemCount: 0,
    quantity: 0,
    subtotal: 0,
  });
});

test("a second anonymous agent cannot mutate another guest's cart item", async () => {
  const { app, agent: first } = createFixture();
  const second = request.agent(app);
  const firstToken = await csrf(first);
  const secondToken = await csrf(second);
  await first
    .post("/api/cart/items")
    .set("X-CSRF-Token", firstToken)
    .send({ productId: 1, quantity: 1 });

  const response = await second
    .patch("/api/cart/items/1")
    .set("X-CSRF-Token", secondToken)
    .send({ quantity: 2 });

  assert.equal(response.status, 404);
  assert.equal(response.body.code, "CART_ITEM_NOT_FOUND");
  assert.equal((await first.get("/api/cart")).body.data.items[0].quantity, 1);
});

test("adding or updating past available stock returns the normalized stock conflict", async () => {
  const { agent } = createFixture();
  const token = await csrf(agent);
  const add = await agent
    .post("/api/cart/items")
    .set("X-CSRF-Token", token)
    .send({ productId: 2, quantity: 1 });
  assert.equal(add.status, 409);
  assert.deepEqual(add.body, {
    message: "Requested quantity is unavailable",
    code: "INSUFFICIENT_STOCK",
  });

  await agent
    .post("/api/cart/items")
    .set("X-CSRF-Token", token)
    .send({ productId: 1, quantity: 2 });
  const update = await agent
    .patch("/api/cart/items/1")
    .set("X-CSRF-Token", token)
    .send({ quantity: 6 });
  assert.equal(update.status, 409);
  assert.equal(update.body.code, "INSUFFICIENT_STOCK");
});

test("an authenticated cart is resolved only from session auth, not URL or body user ids", async () => {
  const { agent } = createFixture();
  const token = await csrf(agent);
  await agent.post("/api/test-login").set("X-CSRF-Token", token);

  const added = await agent
    .post("/api/cart/items")
    .set("X-CSRF-Token", token)
    .send({ productId: 1, quantity: 1, userId: 999 });

  assert.equal(added.status, 400);
  assert.equal(added.body.code, "VALIDATION_ERROR");

  const valid = await agent
    .post("/api/cart/items")
    .set("X-CSRF-Token", token)
    .send({ productId: 1, quantity: 1 });
  assert.equal(valid.status, 201);
  assert.equal(valid.body.data.items.length, 1);
  assert.equal((await agent.get("/api/cart")).body.data.items.length, 1);
});
