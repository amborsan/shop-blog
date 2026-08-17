import "dotenv/config";
import { createHmac, randomBytes } from "node:crypto";

const smokeSecret = process.env.SESSION_SECRET || "commerce-smoke-only-secret-at-least-32-characters";
process.env.SESSION_SECRET = smokeSecret;

const [{ default: pool }, { createSessionMiddleware }, { createUserRepository }, { default: apiRoutes }, { createApp }] = await Promise.all([
  import("../src/config/db.js"),
  import("../src/config/session.js"),
  import("../src/middleware/auth.js"),
  import("../src/routes/api/index.js"),
  import("../src/app.js"),
]);

const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
const generated = {
  email: `codex-smoke-${suffix}@example.test`,
  username: `codex-smoke-${suffix}`,
  userId: null,
  orderId: null,
  productId: null,
  productStock: null,
  sessionIds: new Set(),
  guestKeys: new Set(),
};

const cookies = new Map();
let server;
let sessionStore;

function pass(message) {
  console.log(`PASS ${message}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
  pass(message);
}

function captureSession(cookieValue) {
  if (!cookieValue) return;
  const decoded = decodeURIComponent(cookieValue);
  if (!decoded.startsWith("s:")) return;
  const sessionId = decoded.slice(2).split(".", 1)[0];
  if (!sessionId) return;
  generated.sessionIds.add(sessionId);
  generated.guestKeys.add(
    createHmac("sha256", smokeSecret).update(sessionId).digest("hex"),
  );
}

function storeSetCookies(headers) {
  const values = typeof headers.getSetCookie === "function"
    ? headers.getSetCookie()
    : [headers.get("set-cookie")].filter(Boolean);
  for (const header of values) {
    const pair = header.split(";", 1)[0];
    const separator = pair.indexOf("=");
    if (separator < 1) continue;
    const name = pair.slice(0, separator);
    const value = pair.slice(separator + 1);
    if (value) cookies.set(name, value);
    else cookies.delete(name);
    if (name === "shop.sid") captureSession(value);
  }
}

async function request(baseUrl, path, { method = "GET", body, csrfToken } = {}) {
  const headers = {};
  if (cookies.size > 0) {
    headers.cookie = [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }
  if (body !== undefined) headers["content-type"] = "application/json";
  if (csrfToken) headers["x-csrf-token"] = csrfToken;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  storeSetCookies(response.headers);
  const text = await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  return { response, data };
}

async function startServer() {
  const sessionMiddleware = createSessionMiddleware({ pool, secret: smokeSecret, isProduction: false });
  sessionStore = sessionMiddleware.sessionStore;
  const app = createApp({
    apiRouter: apiRoutes,
    sessionMiddleware,
    userRepository: createUserRepository({ pool }),
  });
  return new Promise((resolve, reject) => {
    const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
    listening.once("error", reject);
  });
}

async function cleanup() {
  if (!generated.email.startsWith("codex-smoke-")) {
    throw new Error("Refusing cleanup for a non-smoke email");
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    if (!generated.userId) {
      const [users] = await connection.query(
        "SELECT user_id FROM users WHERE user_email = ? LIMIT 1",
        [generated.email],
      );
      generated.userId = users[0] ? Number(users[0].user_id) : null;
    }

    const orderIds = new Set();
    if (generated.orderId) orderIds.add(generated.orderId);
    if (generated.userId) {
      const [orders] = await connection.query("SELECT id FROM orders WHERE uid = ?", [generated.userId]);
      for (const order of orders) orderIds.add(Number(order.id));
    }
    for (const orderId of orderIds) {
      await connection.query("DELETE FROM order_items WHERE order_id = ?", [orderId]);
      await connection.query("DELETE FROM orders WHERE id = ?", [orderId]);
    }

    if (generated.userId) {
      await connection.query("DELETE FROM carts WHERE user_id = ?", [generated.userId]);
    }
    for (const guestKey of generated.guestKeys) {
      await connection.query("DELETE FROM carts WHERE guest_key = ?", [guestKey]);
    }
    for (const sessionId of generated.sessionIds) {
      await connection.query("DELETE FROM sessions WHERE session_id = ?", [sessionId]);
    }
    if (generated.userId) {
      await connection.query(
        "DELETE FROM users WHERE user_id = ? AND user_email = ?",
        [generated.userId, generated.email],
      );
    }
    if (generated.productId && generated.productStock !== null) {
      await connection.query(
        "UPDATE products SET product_stock_qty = ? WHERE product_id = ?",
        [generated.productStock, generated.productId],
      );
    }
    await connection.commit();
    console.log(
      `CLEANUP user=${generated.userId ?? "none"} orders=${[...orderIds].join(",") || "none"} sessions=${[...generated.sessionIds].join(",") || "none"} product=${generated.productId ?? "none"}`,
    );

    const [remainingUsers] = await connection.query(
      "SELECT COUNT(*) AS count FROM users WHERE user_email = ?",
      [generated.email],
    );
    assert(Number(remainingUsers[0].count) === 0, "cleanup removed the generated user");
    for (const orderId of orderIds) {
      const [remainingOrders] = await connection.query(
        "SELECT COUNT(*) AS count FROM orders WHERE id = ?",
        [orderId],
      );
      const [remainingItems] = await connection.query(
        "SELECT COUNT(*) AS count FROM order_items WHERE order_id = ?",
        [orderId],
      );
      assert(Number(remainingOrders[0].count) === 0, `cleanup removed order ${orderId}`);
      assert(Number(remainingItems[0].count) === 0, `cleanup removed items for order ${orderId}`);
    }
    for (const sessionId of generated.sessionIds) {
      const [remainingSessions] = await connection.query(
        "SELECT COUNT(*) AS count FROM sessions WHERE session_id = ?",
        [sessionId],
      );
      assert(Number(remainingSessions[0].count) === 0, `cleanup removed session ${sessionId}`);
    }
    if (generated.productId && generated.productStock !== null) {
      const [restoredProducts] = await connection.query(
        "SELECT product_stock_qty FROM products WHERE product_id = ?",
        [generated.productId],
      );
      assert(
        Number(restoredProducts[0]?.product_stock_qty) === generated.productStock,
        `cleanup restored product ${generated.productId} stock`,
      );
    }
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function main() {
  const [products] = await pool.query(
    `SELECT product_id, product_stock_qty
     FROM products
     WHERE product_status = 1 AND product_stock = b'1' AND product_stock_qty >= 2
     ORDER BY product_id ASC
     LIMIT 1`,
  );
  assert(products.length === 1, "selected an active product with at least two units");
  generated.productId = Number(products[0].product_id);
  generated.productStock = Number(products[0].product_stock_qty);

  server = await startServer();
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const guestSession = await request(baseUrl, "/api/auth/session");
  assert(guestSession.response.status === 200, "created an anonymous session over HTTP");
  const guestCsrf = guestSession.data?.data?.csrfToken;
  assert(typeof guestCsrf === "string" && guestCsrf.length === 64, "received the guest CSRF token");

  const guestAdd = await request(baseUrl, "/api/cart/items", {
    method: "POST",
    csrfToken: guestCsrf,
    body: { productId: generated.productId, quantity: 1 },
  });
  assert(guestAdd.response.status === 201, "added one unit to the guest cart");
  assert(guestAdd.data?.data?.summary?.quantity === 1, "guest cart reports one unit");

  const registration = await request(baseUrl, "/api/auth/register", {
    method: "POST",
    csrfToken: guestCsrf,
    body: {
      firstName: "Codex",
      lastName: "Smoke",
      username: generated.username,
      email: generated.email,
      password: "Smoke-test-2026!",
    },
  });
  assert(registration.response.status === 201, "registered the generated customer");
  generated.userId = Number(registration.data?.data?.user?.id);
  assert(Number.isInteger(generated.userId) && generated.userId > 0, "captured the generated user ID");
  const customerCsrf = registration.data?.data?.csrfToken;
  assert(typeof customerCsrf === "string" && customerCsrf !== guestCsrf, "registration rotated the CSRF token");

  const merged = await request(baseUrl, "/api/cart");
  assert(merged.response.status === 200, "read the authenticated cart");
  assert(merged.data?.data?.summary?.quantity === 1, "guest cart merged into the customer cart");
  assert(merged.data?.data?.items?.[0]?.productId === generated.productId, "merged cart retained the selected product");

  const checkout = await request(baseUrl, "/api/checkout", {
    method: "POST",
    csrfToken: customerCsrf,
    body: {
      shippingName: "Codex Smoke",
      shippingAddress: "1 Disposable Test Lane",
      shippingCity: "Berlin",
      shippingCountry: "Germany",
      shippingZipcode: "10115",
      paymentMethod: "cash_on_delivery",
      notes: "Disposable commerce smoke test",
    },
  });
  assert(checkout.response.status === 201, "checked out with cash on delivery");
  generated.orderId = Number(checkout.data?.data?.orderId);
  assert(Number.isInteger(generated.orderId) && generated.orderId > 0, "captured the generated order ID");

  const order = await request(baseUrl, `/api/orders/${generated.orderId}`);
  assert(order.response.status === 200, "read the generated owned order");
  assert(order.data?.data?.id === generated.orderId, "owned order response has the generated ID");
  assert(order.data?.data?.items?.[0]?.productId === generated.productId, "owned order contains the selected product snapshot");

  const [stockRows] = await pool.query(
    "SELECT product_stock_qty FROM products WHERE product_id = ?",
    [generated.productId],
  );
  assert(Number(stockRows[0]?.product_stock_qty) === generated.productStock - 1, "checkout decreased product stock by one");

  const logout = await request(baseUrl, "/api/auth/logout", { method: "POST", csrfToken: customerCsrf });
  assert(logout.response.status === 204, "logged out the generated customer");
  const forbiddenOrder = await request(baseUrl, `/api/orders/${generated.orderId}`);
  assert(forbiddenOrder.response.status === 401, "logged-out order access returns 401");
}

let failure;
try {
  await main();
} catch (error) {
  failure = error;
  console.error(`FAIL ${error.message}`);
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (sessionStore) await sessionStore.close();
  try {
    await cleanup();
  } catch (cleanupError) {
    failure ??= cleanupError;
    console.error(`CLEANUP FAILED ${cleanupError.message}`);
  }
  await pool.end();
}

if (failure) process.exitCode = 1;
