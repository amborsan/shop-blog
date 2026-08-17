import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import session from "express-session";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createAuthRouter } from "../src/features/auth/auth.routes.js";
import { createAuthService } from "../src/features/auth/auth.service.js";

const validRegistration = {
  firstName: "Ada",
  lastName: "Lovelace",
  username: "student",
  email: "student@example.com",
  password: "password",
};

function createMemoryRepository() {
  let nextId = 1;
  const users = new Map();

  return {
    async insertUser(input) {
      const duplicate = [...users.values()].some(
        (user) => user.username === input.username || user.email === input.email,
      );
      if (duplicate) {
        throw Object.assign(new Error("duplicate"), { code: "ER_DUP_ENTRY" });
      }

      const id = nextId++;
      users.set(id, {
        id,
        username: input.username,
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        groupId: 5,
        groupName: "CUSTOMER",
        passwordHash: input.passwordHash,
        state: 1,
      });
      return id;
    },
    async findByLogin(login) {
      return [...users.values()].find(
        (user) => user.username === login || user.email === login,
      ) ?? null;
    },
    async findActiveById(userId) {
      const user = users.get(userId);
      if (!user || user.state !== 1) return null;
      return {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        groupId: user.groupId,
        groupName: user.groupName,
      };
    },
    async updateLastLogin(userId) {
      const user = users.get(userId);
      if (user) user.lastLoginUpdated = true;
    },
  };
}

const passwords = {
  async hash(password) {
    const encoded = Buffer.from(password)
      .toString("base64")
      .replaceAll("=", "a")
      .padEnd(53, "a")
      .slice(0, 53);
    return `$2b$12$${encoded}`;
  },
  async compare(password, hash) {
    return hash === await this.hash(password);
  },
};

function cookieValue(response) {
  return response.headers["set-cookie"]?.[0]?.split(";", 1)[0];
}

function sessionIdFromCookie(cookie) {
  const encodedValue = cookie.slice(cookie.indexOf("=") + 1);
  return decodeURIComponent(encodedValue).slice(2).split(".", 1)[0];
}

function createFixture({
  repository = createMemoryRepository(),
  mergeGuestCart,
} = {}) {
  const merges = [];
  const derivedSessionIds = [];
  const authService = createAuthService({
    authRepository: repository,
    userRepository: repository,
    passwords,
  });
  const authRouter = createAuthRouter({
    authService,
    userRepository: repository,
    deriveGuestKey(req) {
      derivedSessionIds.push(req.sessionID);
      return `guest:${req.sessionID}`;
    },
    mergeGuestCart: mergeGuestCart ?? (async (input) => {
      merges.push(input);
    }),
  });
  const apiRouter = express.Router().use("/auth", authRouter);
  const sessionMiddleware = session({
    name: "shop.sid",
    secret: "route-test-secret-at-least-32-characters",
    resave: false,
    saveUninitialized: false,
  });
  const app = createApp({ apiRouter, sessionMiddleware });

  return { agent: request.agent(app), repository, merges, derivedSessionIds };
}

async function currentSession(agent) {
  return agent.get("/api/auth/session");
}

async function register(agent, csrfToken, body = validRegistration) {
  return agent
    .post("/api/auth/register")
    .set("X-CSRF-Token", csrfToken)
    .send(body);
}

test("session response initializes CSRF and describes an anonymous visitor", async () => {
  const { agent } = createFixture();
  const response = await currentSession(agent);

  assert.equal(response.status, 200);
  assert.equal(response.body.data.authenticated, false);
  assert.equal(response.body.data.user, null);
  assert.match(response.body.data.csrfToken, /^[a-f0-9]{64}$/);
  assert.match(cookieValue(response), /^shop\.sid=/);
});

test("registration rotates the session and CSRF token, merges once, and exposes no hash", async () => {
  const { agent, merges, derivedSessionIds } = createFixture();
  const before = await currentSession(agent);
  const oldCookie = cookieValue(before);
  const response = await register(agent, before.body.data.csrfToken);

  assert.equal(response.status, 201);
  assert.equal(response.body.data.authenticated, true);
  assert.deepEqual(response.body.data.user, {
    id: 1,
    username: "student",
    email: "student@example.com",
    firstName: "Ada",
    lastName: "Lovelace",
    groupId: 5,
    groupName: "CUSTOMER",
  });
  assert.equal(JSON.stringify(response.body).includes("password"), false);
  assert.notEqual(response.body.data.csrfToken, before.body.data.csrfToken);
  assert.notEqual(cookieValue(response), oldCookie);
  assert.equal(derivedSessionIds.length, 1);
  assert.equal(derivedSessionIds[0], sessionIdFromCookie(oldCookie));
  assert.notEqual(derivedSessionIds[0], sessionIdFromCookie(cookieValue(response)));
  assert.deepEqual(merges, [{ guestKey: `guest:${derivedSessionIds[0]}`, userId: 1 }]);

  const persisted = await currentSession(agent);
  assert.equal(persisted.body.data.user.id, 1);
  assert.equal(persisted.body.data.csrfToken, response.body.data.csrfToken);
});

test("login rotates the session and CSRF token and merges the captured guest once", async () => {
  const fixture = createFixture();
  const registrationSession = await currentSession(fixture.agent);
  const registered = await register(
    fixture.agent,
    registrationSession.body.data.csrfToken,
  );
  await fixture.agent
    .post("/api/auth/logout")
    .set("X-CSRF-Token", registered.body.data.csrfToken);

  fixture.merges.length = 0;
  fixture.derivedSessionIds.length = 0;
  const before = await currentSession(fixture.agent);
  const response = await fixture.agent
    .post("/api/auth/login")
    .set("X-CSRF-Token", before.body.data.csrfToken)
    .send({ login: "STUDENT@EXAMPLE.COM", password: "password" });

  assert.equal(response.status, 200);
  assert.equal(response.body.data.authenticated, true);
  assert.notEqual(response.body.data.csrfToken, before.body.data.csrfToken);
  assert.notEqual(cookieValue(response), cookieValue(before));
  assert.equal(fixture.derivedSessionIds.length, 1);
  assert.equal(
    fixture.derivedSessionIds[0],
    sessionIdFromCookie(cookieValue(before)),
  );
  assert.notEqual(
    fixture.derivedSessionIds[0],
    sessionIdFromCookie(cookieValue(response)),
  );
  assert.deepEqual(fixture.merges, [{
    guestKey: `guest:${fixture.derivedSessionIds[0]}`,
    userId: 1,
  }]);

  const persisted = await currentSession(fixture.agent);
  assert.equal(persisted.body.data.user.id, 1);
  assert.equal(persisted.body.data.csrfToken, response.body.data.csrfToken);
});

test("duplicate username or email returns a conflict", async () => {
  const { agent } = createFixture();
  const before = await currentSession(agent);
  const first = await register(agent, before.body.data.csrfToken);
  const loggedOut = await agent
    .post("/api/auth/logout")
    .set("X-CSRF-Token", first.body.data.csrfToken);
  assert.equal(loggedOut.status, 204);
  const anonymous = await currentSession(agent);

  const response = await register(agent, anonymous.body.data.csrfToken, {
    ...validRegistration,
    firstName: "Grace",
  });

  assert.equal(response.status, 409);
  assert.equal(response.body.code, "ACCOUNT_EXISTS");
});

test("logout destroys authentication and the next session is anonymous", async () => {
  const { agent } = createFixture();
  const before = await currentSession(agent);
  const registered = await register(agent, before.body.data.csrfToken);

  const logout = await agent
    .post("/api/auth/logout")
    .set("X-CSRF-Token", registered.body.data.csrfToken);
  assert.equal(logout.status, 204);

  const after = await currentSession(agent);
  assert.equal(after.body.data.authenticated, false);
  assert.equal(after.body.data.user, null);
  assert.notEqual(after.body.data.csrfToken, registered.body.data.csrfToken);
});

test("a failed guest-cart merge cannot persist authenticated identity", async () => {
  const fixture = createFixture({
    async mergeGuestCart() {
      throw new Error("merge failed");
    },
  });
  const before = await currentSession(fixture.agent);

  const registration = await register(
    fixture.agent,
    before.body.data.csrfToken,
  );
  assert.equal(registration.status, 500);

  const after = await currentSession(fixture.agent);
  assert.equal(after.status, 200);
  assert.equal(after.body.data.authenticated, false);
  assert.equal(after.body.data.user, null);
});
