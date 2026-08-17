import { createHmac } from "node:crypto";

function guestKeyForSession(sessionID, secret) {
  if (typeof sessionID !== "string" || !sessionID) {
    throw new TypeError("A session id is required for guest cart ownership");
  }
  if (typeof secret !== "string" || !secret) {
    throw new TypeError("SESSION_SECRET is required for guest cart ownership");
  }

  return createHmac("sha256", secret).update(sessionID).digest("hex");
}

function authenticatedUserId(req) {
  const userId = req.session?.auth?.userId;
  return Number.isInteger(userId) && userId > 0 ? userId : null;
}

export function createCartOwner({ secret }) {
  return {
    deriveGuestKey(req) {
      return guestKeyForSession(req.sessionID, secret);
    },
    ownerFromRequest(req) {
      const userId = authenticatedUserId(req);
      if (userId) return { type: "user", userId };
      return { type: "guest", guestKey: guestKeyForSession(req.sessionID, secret) };
    },
  };
}

export function deriveGuestKey(req) {
  return guestKeyForSession(req.sessionID, process.env.SESSION_SECRET);
}

export function ownerFromRequest(req) {
  const userId = authenticatedUserId(req);
  if (userId) return { type: "user", userId };
  return { type: "guest", guestKey: deriveGuestKey(req) };
}
