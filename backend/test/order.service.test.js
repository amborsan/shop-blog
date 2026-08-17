import assert from "node:assert/strict";
import test from "node:test";
import { createOrderRepository } from "../src/features/orders/order.repository.js";
import {
  centsToMoney,
  createOrderService,
  moneyToCents,
  totalLines,
} from "../src/features/orders/order.service.js";

const checkoutInput = {
  shippingName: "Ada Lovelace",
  shippingAddress: "12 Analytical Engine Way",
  shippingCity: "London",
  shippingCountry: "United Kingdom",
  shippingZipcode: "SW1A 1AA",
  paymentMethod: "cash_on_delivery",
  notes: "Leave with the concierge",
};

function transactionalFixture({
  cart = { id: 8 },
  cartItems = [
    { product_id: 9, quantity: 1 },
    { product_id: 3, quantity: 2 },
  ],
  products = new Map([
    [3, {
      product_id: 3,
      product_name: "Keyboard",
      product_img: "keyboard.jpg",
      product_status: 1,
      product_stock: Buffer.from([1]),
      product_stock_qty: 4,
      product_price: "25.00",
      product_sale_price: "19.99",
    }],
    [9, {
      product_id: 9,
      product_name: "Cable",
      product_img: "cable.jpg",
      product_status: 1,
      product_stock: Buffer.from([1]),
      product_stock_qty: 7,
      product_price: "10.00",
      product_sale_price: null,
    }],
  ]),
  decrement = () => true,
} = {}) {
  const events = [];
  const inserted = { order: null, items: null };
  const transaction = {
    async lockCartByUser(userId) {
      events.push(`lock-cart:${userId}`);
      return cart;
    },
    async lockCartItems(cartId) {
      events.push(`lock-items:${cartId}`);
      return cartItems;
    },
    async lockProduct(productId) {
      events.push(`lock-product:${productId}`);
      return products.get(productId) ?? null;
    },
    async insertOrder(input) {
      events.push("insert-order");
      inserted.order = input;
      return 501;
    },
    async insertOrderItems(orderId, items) {
      events.push(`insert-items:${orderId}`);
      inserted.items = items;
    },
    async decrementProduct(productId, quantity) {
      events.push(`decrement:${productId}:${quantity}`);
      return decrement(productId, quantity);
    },
    async deleteCart(cartId) {
      events.push(`delete-cart:${cartId}`);
    },
  };
  const repository = {
    async withTransaction(work) {
      events.push("begin");
      try {
        const result = await work(transaction);
        events.push("commit");
        return result;
      } catch (error) {
        events.push("rollback");
        throw error;
      } finally {
        events.push("release");
      }
    },
  };

  return { repository, events, inserted };
}

test("money helpers keep checkout arithmetic in integer cents", () => {
  assert.equal(moneyToCents("19.99"), 1999);
  assert.equal(centsToMoney(1999), 19.99);
  assert.equal(totalLines([{ unitPriceCents: 1999, quantity: 3 }]), 5997);
});

test("checkout locks products in ID order and commits server-calculated snapshots", async () => {
  const fixture = transactionalFixture();
  const service = createOrderService({ repository: fixture.repository });

  const result = await service.checkout({ userId: 44, input: checkoutInput });

  assert.deepEqual(result, {
    orderId: 501,
    subtotal: 49.98,
    total: 49.98,
    itemCount: 2,
  });
  assert.deepEqual(fixture.inserted.order, {
    userId: 44,
    total: 49.98,
    shippingName: checkoutInput.shippingName,
    shippingAddress: checkoutInput.shippingAddress,
    shippingCity: checkoutInput.shippingCity,
    shippingCountry: checkoutInput.shippingCountry,
    shippingZipcode: checkoutInput.shippingZipcode,
    paymentMethod: "cash_on_delivery",
    shippingCost: 0,
    taxAmount: 0,
    discountAmount: 0,
    notes: checkoutInput.notes,
  });
  assert.deepEqual(fixture.inserted.items, [
    { productId: 3, name: "Keyboard", image: "keyboard.jpg", quantity: 2, unitPrice: 19.99 },
    { productId: 9, name: "Cable", image: "cable.jpg", quantity: 1, unitPrice: 10 },
  ]);
  assert.deepEqual(fixture.events, [
    "begin",
    "lock-cart:44",
    "lock-items:8",
    "lock-product:3",
    "lock-product:9",
    "insert-order",
    "insert-items:501",
    "decrement:3:2",
    "decrement:9:1",
    "delete-cart:8",
    "commit",
    "release",
  ]);
});

test("checkout rejects an empty cart and rolls the transaction back", async () => {
  const fixture = transactionalFixture({ cart: null });
  const service = createOrderService({ repository: fixture.repository });

  await assert.rejects(
    service.checkout({ userId: 44, input: checkoutInput }),
    (error) => error.status === 400 && error.code === "EMPTY_CART",
  );
  assert.deepEqual(fixture.events, [
    "begin",
    "lock-cart:44",
    "rollback",
    "release",
  ]);
});

test("checkout validates status and stock only after locking every product", async () => {
  const products = new Map([
    [3, {
      product_id: 3,
      product_name: "Keyboard",
      product_img: "keyboard.jpg",
      product_status: 1,
      product_stock: Buffer.from([1]),
      product_stock_qty: 1,
      product_price: "19.99",
      product_sale_price: null,
    }],
    [9, {
      product_id: 9,
      product_name: "Cable",
      product_img: "cable.jpg",
      product_status: 0,
      product_stock: Buffer.from([1]),
      product_stock_qty: 20,
      product_price: "10.00",
      product_sale_price: null,
    }],
  ]);
  const fixture = transactionalFixture({ products });
  const service = createOrderService({ repository: fixture.repository });

  await assert.rejects(
    service.checkout({ userId: 44, input: checkoutInput }),
    (error) => error.status === 409 && error.code === "INSUFFICIENT_STOCK",
  );
  assert.deepEqual(fixture.events, [
    "begin",
    "lock-cart:44",
    "lock-items:8",
    "lock-product:3",
    "lock-product:9",
    "rollback",
    "release",
  ]);
});

test("a zero-row stock decrement rolls back without deleting the cart", async () => {
  const fixture = transactionalFixture({
    decrement(productId) {
      return productId !== 9;
    },
  });
  const service = createOrderService({ repository: fixture.repository });

  await assert.rejects(
    service.checkout({ userId: 44, input: checkoutInput }),
    (error) => error.status === 409 && error.code === "INSUFFICIENT_STOCK",
  );
  assert.deepEqual(fixture.events.slice(-3), [
    "decrement:9:1",
    "rollback",
    "release",
  ]);
  assert.equal(fixture.events.some((event) => event.startsWith("delete-cart")), false);
  assert.equal(fixture.events.includes("commit"), false);
});

test("repository transactions roll back and release while preserving the original error", async () => {
  const events = [];
  const original = new Error("write failed");
  const connection = {
    async beginTransaction() { events.push("begin"); },
    async rollback() { events.push("rollback"); },
    async commit() { events.push("commit"); },
    release() { events.push("release"); },
  };
  const repository = createOrderRepository({
    pool: { async getConnection() { events.push("connection"); return connection; } },
  });

  await assert.rejects(
    repository.withTransaction(async () => { throw original; }),
    (error) => error === original,
  );
  assert.deepEqual(events, ["connection", "begin", "rollback", "release"]);
});

test("repository checkout primitives use separate deterministic locking reads", async () => {
  const calls = [];
  const connection = {
    async beginTransaction() { calls.push({ operation: "begin" }); },
    async commit() { calls.push({ operation: "commit" }); },
    async rollback() { calls.push({ operation: "rollback" }); },
    release() { calls.push({ operation: "release" }); },
    async query(sql, params) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      calls.push({ operation: "query", sql: normalized, params });
      if (normalized.startsWith("SELECT cart_id AS id")) return [[{ id: 8 }]];
      if (normalized.startsWith("SELECT cart_item_id")) {
        return [[{ cart_item_id: 4, product_id: 3, quantity: 2 }]];
      }
      if (normalized.startsWith("SELECT product_id")) {
        return [[{
          product_id: 3,
          product_name: "Keyboard",
          product_img: "keyboard.jpg",
          product_status: 1,
          product_stock: Buffer.from([1]),
          product_stock_qty: 4,
          product_price: "19.99",
          product_sale_price: null,
        }]];
      }
      if (normalized.startsWith("INSERT INTO orders")) return [{ insertId: 501 }];
      if (normalized.startsWith("UPDATE products")) return [{ affectedRows: 1 }];
      return [{ affectedRows: 1 }];
    },
  };
  const repository = createOrderRepository({
    pool: { async getConnection() { return connection; } },
  });

  await repository.withTransaction(async (transaction) => {
    assert.deepEqual(await transaction.lockCartByUser(44), { id: 8 });
    assert.equal((await transaction.lockCartItems(8))[0].product_id, 3);
    assert.equal((await transaction.lockProduct(3)).product_id, 3);
    assert.equal(await transaction.insertOrder({
      userId: 44,
      total: 39.98,
      ...checkoutInput,
      shippingCost: 0,
      taxAmount: 0,
      discountAmount: 0,
    }), 501);
    await transaction.insertOrderItems(501, [
      { productId: 3, name: "Keyboard", image: "keyboard.jpg", quantity: 2, unitPrice: 19.99 },
    ]);
    assert.equal(await transaction.decrementProduct(3, 2), true);
    await transaction.deleteCart(8);
  });

  const queries = calls.filter((call) => call.operation === "query");
  assert.match(queries[0].sql, /WHERE user_id = \? LIMIT 1 FOR UPDATE$/);
  assert.deepEqual(queries[0].params, [44]);
  assert.match(queries[1].sql, /WHERE cart_id = \? ORDER BY product_id ASC FOR UPDATE$/);
  assert.deepEqual(queries[1].params, [8]);
  assert.match(queries[2].sql, /WHERE product_id = \? FOR UPDATE$/);
  assert.deepEqual(queries[2].params, [3]);
  assert.match(queries[4].sql, /^INSERT INTO order_items .* VALUES \(\?, \?, \?, \?, \?, \?, NOW\(\)\)$/);
  assert.deepEqual(queries[4].params, [501, 3, "Keyboard", "keyboard.jpg", 2, 19.99]);
  assert.match(queries[5].sql, /product_stock_qty >= \?$/);
  assert.deepEqual(queries[5].params, [2, 3, 2]);
  assert.deepEqual(calls.slice(-2), [
    { operation: "commit" },
    { operation: "release" },
  ]);
});

test("order reads serialize stored totals and item price snapshots", async () => {
  const repository = {
    async listOrders(userId) {
      assert.equal(userId, 77);
      return [{
        id: 10,
        total: "49.98",
        paymentMethod: "cash_on_delivery",
        orderStatus: "pending",
        shippingStatus: "pending",
        createdAt: "2026-08-17T08:00:00.000Z",
        itemCount: "2",
      }];
    },
    async findOrderById(userId, orderId) {
      assert.deepEqual([userId, orderId], [77, 10]);
      return {
        id: 10,
        total: "49.98",
        paymentMethod: "cash_on_delivery",
        orderStatus: "pending",
        shippingStatus: "pending",
        createdAt: "2026-08-17T08:00:00.000Z",
        shippingName: "Ada Lovelace",
        shippingAddress: "12 Analytical Engine Way",
        shippingCity: "London",
        shippingCountry: "United Kingdom",
        shippingZipcode: "SW1A 1AA",
        notes: null,
      };
    },
    async listOrderItems(orderId) {
      assert.equal(orderId, 10);
      return [{
        id: 5,
        productId: 3,
        name: "Keyboard",
        image: "keyboard.jpg",
        quantity: 2,
        unitPrice: "19.99",
      }];
    },
  };
  const service = createOrderService({ repository });

  assert.deepEqual(await service.listOrders(77), [{
    id: 10,
    total: 49.98,
    paymentMethod: "cash_on_delivery",
    orderStatus: "pending",
    shippingStatus: "pending",
    createdAt: "2026-08-17T08:00:00.000Z",
    itemCount: 2,
  }]);
  assert.deepEqual(await service.getOrder(77, 10), {
    id: 10,
    total: 49.98,
    paymentMethod: "cash_on_delivery",
    orderStatus: "pending",
    shippingStatus: "pending",
    createdAt: "2026-08-17T08:00:00.000Z",
    itemCount: 1,
    shippingName: "Ada Lovelace",
    shippingAddress: "12 Analytical Engine Way",
    shippingCity: "London",
    shippingCountry: "United Kingdom",
    shippingZipcode: "SW1A 1AA",
    notes: null,
    items: [{
      id: 5,
      productId: 3,
      name: "Keyboard",
      image: "keyboard.jpg",
      quantity: 2,
      unitPrice: 19.99,
      subtotal: 39.98,
    }],
  });
});

test("repository order detail scopes the lookup to both order and session owner", async () => {
  const queries = [];
  const repository = createOrderRepository({
    pool: {
      async query(sql, params) {
        queries.push({ sql: sql.replace(/\s+/g, " ").trim(), params });
        return [[]];
      },
    },
  });

  assert.equal(await repository.findOrderById(77, 20), null);

  assert.match(queries[0].sql, /WHERE o\.id = \? AND o\.uid = \? LIMIT 1$/);
  assert.deepEqual(queries[0].params, [20, 77]);
});

test("owned detail reads do not reveal another customer's order", async () => {
  const calls = [];
  const repository = {
    async findOrderById(userId, orderId) {
      calls.push(["find", userId, orderId]);
      return null;
    },
    async listOrderItems(orderId) {
      calls.push(["items", orderId]);
      return [];
    },
  };
  const service = createOrderService({ repository });

  await assert.rejects(
    service.getOrder(77, 900),
    (error) => error.status === 404 && error.code === "ORDER_NOT_FOUND",
  );
  assert.deepEqual(calls, [["find", 77, 900]]);
});
