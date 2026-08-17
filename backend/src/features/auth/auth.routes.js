import express from "express";
import { parseInput } from "../../http/validation.js";
import { ensureCsrfToken } from "../../middleware/csrf.js";
import { loginInput, registerInput } from "./auth.schemas.js";
import { sessionPayload } from "./auth.service.js";

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}

function destroySession(req) {
  return new Promise((resolve, reject) => {
    req.session.destroy((error) => (error ? reject(error) : resolve()));
  });
}

async function establishAuthenticatedSession({
  req,
  user,
  deriveGuestKey,
  mergeGuestCart,
}) {
  const guestKey = await deriveGuestKey(req);

  await regenerateSession(req);
  try {
    ensureCsrfToken(req);
    await mergeGuestCart({ guestKey, userId: user.id });
    req.session.auth = { userId: user.id };
    await saveSession(req);
  } catch (error) {
    delete req.session.auth;
    try {
      await destroySession(req);
    } catch {
      // Preserve the merge/save failure while leaving no identity to auto-save.
    }
    throw error;
  }
}

export function createAuthRouter({
  authService,
  userRepository,
  deriveGuestKey,
  mergeGuestCart,
}) {
  if (typeof deriveGuestKey !== "function" || typeof mergeGuestCart !== "function") {
    throw new TypeError("Auth routes require guest-key and cart-merge dependencies");
  }

  const router = express.Router();

  router.get("/session", async (req, res) => {
    const userId = req.session.auth?.userId;
    const user = Number.isInteger(userId)
      ? await userRepository.findActiveById(userId)
      : null;

    if (!user && req.session.auth) {
      delete req.session.auth;
    }

    res.json(sessionPayload(req, user));
  });

  router.post("/register", async (req, res) => {
    const input = parseInput(registerInput, req.body);
    const user = await authService.register(input);
    await establishAuthenticatedSession({
      req,
      user,
      deriveGuestKey,
      mergeGuestCart,
    });

    res.status(201).json(sessionPayload(req, user));
  });

  router.post("/login", async (req, res) => {
    const input = parseInput(loginInput, req.body);
    const user = await authService.authenticate(input);
    await establishAuthenticatedSession({
      req,
      user,
      deriveGuestKey,
      mergeGuestCart,
    });

    res.json(sessionPayload(req, user));
  });

  router.post("/logout", async (req, res) => {
    await destroySession(req);
    res.clearCookie("shop.sid");
    res.sendStatus(204);
  });

  return router;
}
