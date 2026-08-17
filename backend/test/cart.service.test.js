import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  createCartOwner,
} from "../src/features/cart/cart.owner.js";
import {
  createCartRepository,
} from "../src/features/cart/cart.repository.js";
import {
  createCartService,
  mergeLines,
} from "../src/features/cart/cart.service.js";

test("guest ownership is an HMAC of the session id and never stores the raw id", () => {
  const secret = "test-session-secret-at-least-32-characters";
  const sessionID = "raw-session-id";
  const { deriveGuestKey, ownerFromRequest } = createCartOwner({ secret });

  const guestKey = deriveGuestKey({ sessionID, session: {} });

  assert.equal(
    guestKey,
    createHmac("sha256", secret).update(sessionID).digest("hex"),
  );
  assert.equal(guestKey.includes(sessionID), false);
  assert.deepEqual(
    ownerFromRequest({ sessionID, session: {} }),
    { type: "guest", guestKey },
  );
});

test("authenticated ownership always wins over a simultaneous session id", () => {
  const { ownerFromRequest } = createCartOwner({
    secret: "test-session-secret-at-least-32-characters",
  });

  assert.deepEqual(
    ownerFromRequest({
      sessionID: "still-present",
      session: { auth: { userId: 42 } },
    }),
    { type: "user", userId: 42 },
  );
});

test("mergeLines combines quantities, clamps to stock, and drops unavailable products", () => {
  const guest = [
    { productId: 1, quantity: 3 },
    { productId: 2, quantity: 2 },
  ];
  const customer = [{ productId: 1, quantity: 4 }];
  const stock = new Map([[1, 5], [2, 0]]);

  assert.deepEqual(
    mergeLines({ guest, customer, stock }),
    [{ productId: 1, quantity: 5 }],
  );
});

test("an absent cart reads as empty without creating a database row", async () => {
  let createCalls = 0;
  const service = createCartService({
    repository: {
      async findCart() {
        return null;
      },
      async createCart() {
        createCalls += 1;
      },
    },
  });

  assert.deepEqual(await service.getCart({ type: "user", userId: 3 }), {
    id: null,
    items: [],
    summary: { itemCount: 0, quantity: 0, subtotal: 0 },
  });
  assert.equal(createCalls, 0);
});

test("cart serialization calculates all money in integer cents", async () => {
  const service = createCartService({
    repository: {
      async findCart() {
        return { id: 9 };
      },
      async listItems() {
        return [{
          cart_item_id: 11,
          product_id: 2,
          product_name: "Decimal Widget",
          product_img: "widget.jpg",
          product_price: "0.10",
          product_sale_price: "0.07",
          product_stock_qty: 20,
          quantity: 3,
        }];
      },
    },
  });

  assert.deepEqual(await service.getCart({ type: "user", userId: 3 }), {
    id: 9,
    items: [{
      id: 11,
      productId: 2,
      name: "Decimal Widget",
      image: "widget.jpg",
      quantity: 3,
      stock: 20,
      unitPrice: 0.07,
      subtotal: 0.21,
    }],
    summary: { itemCount: 1, quantity: 3, subtotal: 0.21 },
  });
});

function transactionFixture({ failOnUpsert = false } = {}) {
  const events = [];
  const carts = [
    { cart_id: 12, user_id: null, guest_key: "guest-key" },
    { cart_id: 8, user_id: 7, guest_key: null },
  ];
  const connection = {
    async beginTransaction() {
      events.push("begin");
    },
    async query(sql, params = []) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.includes("FROM carts") && normalized.includes("cart_id = ?")
        && normalized.includes("FOR UPDATE")) {
        events.push(`lock-cart:${params[0]}`);
        return [[carts.find((cart) => cart.cart_id === params[0])].filter(Boolean)];
      }
      if (normalized.includes("FROM carts") && normalized.includes("guest_key = ? OR user_id = ?")) {
        events.push("resolve-carts");
        return [carts];
      }
      if (normalized.includes("FROM cart_items") && normalized.includes("FOR UPDATE")) {
        events.push("lock-lines");
        return [[
          { cart_id: 8, product_id: 1, quantity: 4 },
          { cart_id: 12, product_id: 1, quantity: 3 },
        ]];
      }
      if (normalized.includes("FROM products") && normalized.includes("FOR UPDATE")) {
        events.push("lock-products");
        return [[{
          product_id: 1,
          product_status: Buffer.from([1]),
          product_stock: Buffer.from([1]),
          product_stock_qty: 5,
        }]];
      }
      if (normalized.startsWith("INSERT INTO cart_items")) {
        events.push(`upsert:${params.join(":")}`);
        if (failOnUpsert) throw new Error("write failed");
        return [{ affectedRows: 1 }];
      }
      if (normalized.startsWith("DELETE FROM cart_items")) {
        events.push("delete-line");
        return [{ affectedRows: 0 }];
      }
      if (normalized.startsWith("DELETE FROM carts")) {
        events.push("delete-guest");
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected query: ${normalized}`);
    },
    async commit() {
      events.push("commit");
    },
    async rollback() {
      events.push("rollback");
    },
    release() {
      events.push("release");
    },
  };

  return {
    events,
    pool: {
      async getConnection() {
        return connection;
      },
    },
  };
}

test("guest merge locks deterministically, handles MySQL BIT buffers, and commits", async () => {
  const fixture = transactionFixture();
  const repository = createCartRepository({ pool: fixture.pool });

  await repository.mergeGuestCart({ guestKey: "guest-key", userId: 7 });

  assert.deepEqual(fixture.events, [
    "begin",
    "resolve-carts",
    "lock-cart:8",
    "lock-cart:12",
    "lock-lines",
    "lock-products",
    "upsert:8:1:5",
    "delete-guest",
    "commit",
    "release",
  ]);
});

test("guest merge rolls back and releases when a transactional write fails", async () => {
  const fixture = transactionFixture({ failOnUpsert: true });
  const repository = createCartRepository({ pool: fixture.pool });

  await assert.rejects(
    repository.mergeGuestCart({ guestKey: "guest-key", userId: 7 }),
    /write failed/,
  );
  assert.deepEqual(fixture.events.slice(-2), ["rollback", "release"]);
  assert.equal(fixture.events.includes("commit"), false);
  assert.equal(fixture.events.includes("delete-guest"), false);
});

function mutex() {
  let held = false;
  const waiters = [];
  return {
    async acquire() {
      if (!held) {
        held = true;
        return;
      }
      await new Promise((resolve) => waiters.push(resolve));
    },
    release() {
      const next = waiters.shift();
      if (next) next();
      else held = false;
    },
  };
}

test("simultaneous adds atomically preserve both increments", async () => {
  const cartMutex = mutex();
  let quantity = 0;
  let commits = 0;
  let releases = 0;
  const pool = {
    async getConnection() {
      let ownsCartLock = false;
      return {
        async beginTransaction() {},
        async query(sql, params = []) {
          const normalized = sql.replace(/\s+/g, " ").trim();
          if (normalized.startsWith("INSERT INTO carts")) {
            await cartMutex.acquire();
            ownsCartLock = true;
            return [{ insertId: 1 }];
          }
          if (normalized.includes("FROM cart_items") && normalized.includes("FOR UPDATE")) {
            return [quantity
              ? [{ cart_item_id: 1, product_id: 1, quantity }]
              : []];
          }
          if (normalized.includes("FROM products") && normalized.includes("FOR UPDATE")) {
            return [[{ product_id: 1, product_stock_qty: 10 }]];
          }
          if (normalized.startsWith("INSERT INTO cart_items")) {
            quantity = params[2];
            return [{ affectedRows: 1 }];
          }
          throw new Error(`Unexpected query: ${normalized}`);
        },
        async commit() {
          commits += 1;
          if (ownsCartLock) cartMutex.release();
          ownsCartLock = false;
        },
        async rollback() {
          if (ownsCartLock) cartMutex.release();
          ownsCartLock = false;
        },
        release() {
          releases += 1;
        },
      };
    },
  };
  const repository = createCartRepository({ pool });

  const results = await Promise.all([
    repository.addItem({ type: "guest", guestKey: "same-owner" }, 1, 1),
    repository.addItem({ type: "guest", guestKey: "same-owner" }, 1, 1),
  ]);

  assert.deepEqual(results, [true, true]);
  assert.equal(quantity, 2);
  assert.equal(commits, 2);
  assert.equal(releases, 2);
});

test("simultaneous first-time merges re-read the serialized user cart", async () => {
  const userCartMutex = mutex();
  const carts = new Map([
    [1, { cart_id: 1, user_id: null, guest_key: "guest-a" }],
    [2, { cart_id: 2, user_id: null, guest_key: "guest-b" }],
  ]);
  const items = new Map([
    [1, new Map([[1, 2]])],
    [2, new Map([[1, 3]])],
  ]);
  let resolveCount = 0;
  let releaseResolvers;
  const bothResolved = new Promise((resolve) => {
    releaseResolvers = resolve;
  });
  const lockSequences = [];

  const pool = {
    async getConnection() {
      const locks = [];
      lockSequences.push(locks);
      let ownsUserLock = false;
      return {
        async beginTransaction() {},
        async query(sql, params = []) {
          const normalized = sql.replace(/\s+/g, " ").trim();
          if (normalized.includes("FROM carts")
            && normalized.includes("guest_key = ? OR user_id = ?")) {
            resolveCount += 1;
            if (resolveCount === 2) releaseResolvers();
            await bothResolved;
            return [[...carts.values()].filter(
              (cart) => cart.guest_key === params[0] || cart.user_id === params[1],
            )];
          }
          if (normalized.includes("FROM carts") && normalized.includes("cart_id = ?")
            && normalized.includes("FOR UPDATE")) {
            locks.push(params[0]);
            return [[carts.get(params[0])].filter(Boolean)];
          }
          if (normalized.startsWith("INSERT INTO carts")) {
            await userCartMutex.acquire();
            ownsUserLock = true;
            let userCart = [...carts.values()].find((cart) => cart.user_id === params[0]);
            if (!userCart) {
              userCart = { cart_id: 3, user_id: params[0], guest_key: null };
              carts.set(3, userCart);
              items.set(3, new Map());
            }
            return [{ insertId: userCart.cart_id }];
          }
          if (normalized.includes("FROM cart_items") && normalized.includes("FOR UPDATE")) {
            const rows = [];
            for (const cartId of params) {
              for (const [productId, lineQuantity] of items.get(cartId) ?? []) {
                rows.push({ cart_id: cartId, product_id: productId, quantity: lineQuantity });
              }
            }
            return [rows];
          }
          if (normalized.includes("FROM products") && normalized.includes("FOR UPDATE")) {
            return [[{
              product_id: 1,
              product_status: Buffer.from([1]),
              product_stock: Buffer.from([1]),
              product_stock_qty: 10,
            }]];
          }
          if (normalized.startsWith("INSERT INTO cart_items")) {
            items.get(params[0]).set(params[1], params[2]);
            return [{ affectedRows: 1 }];
          }
          if (normalized.startsWith("DELETE FROM cart_items")) {
            items.get(params[0])?.delete(params[1]);
            return [{ affectedRows: 1 }];
          }
          if (normalized.startsWith("DELETE FROM carts")) {
            carts.delete(params[0]);
            items.delete(params[0]);
            return [{ affectedRows: 1 }];
          }
          throw new Error(`Unexpected query: ${normalized}`);
        },
        async commit() {
          if (ownsUserLock) userCartMutex.release();
          ownsUserLock = false;
        },
        async rollback() {
          if (ownsUserLock) userCartMutex.release();
          ownsUserLock = false;
        },
        release() {},
      };
    },
  };
  const repository = createCartRepository({ pool });

  await Promise.all([
    repository.mergeGuestCart({ guestKey: "guest-a", userId: 7 }),
    repository.mergeGuestCart({ guestKey: "guest-b", userId: 7 }),
  ]);

  assert.equal(items.get(3).get(1), 5);
  assert.deepEqual(lockSequences, [[1, 3], [2, 3]]);
});
