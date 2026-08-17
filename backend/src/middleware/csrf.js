import { randomBytes, timingSafeEqual } from "node:crypto";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function ensureCsrfToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = randomBytes(32).toString("hex");
  }

  return req.session.csrfToken;
}

function csrfTokensMatch(storedToken, suppliedToken) {
  if (typeof storedToken !== "string" || typeof suppliedToken !== "string") {
    return false;
  }

  const stored = Buffer.from(storedToken);
  const supplied = Buffer.from(suppliedToken);
  return stored.length === supplied.length && timingSafeEqual(stored, supplied);
}

export function requireCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  if (csrfTokensMatch(req.session?.csrfToken, req.get("X-CSRF-Token"))) {
    return next();
  }

  return res.status(403).json({
    message: "Invalid CSRF token",
    code: "CSRF_INVALID",
  });
}
