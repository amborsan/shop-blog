import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { createApp } from "../src/app.js";

const apiRouter = express
  .Router()
  .get("/probe", (_req, res) => res.json({ ok: true }));
const sessionMiddleware = (req, _res, next) => {
  req.session = {};
  next();
};

test("mounts injected API routes", async () => {
  const response = await request(
    createApp({ apiRouter, sessionMiddleware }),
  ).get("/api/probe");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { ok: true });
});

test("returns the normalized 404 response", async () => {
  const response = await request(
    createApp({ apiRouter, sessionMiddleware }),
  ).get("/missing");
  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    message: "Route not found",
    code: "NOT_FOUND",
  });
});

test("does not expose internal error details", async () => {
  const failingRouter = express.Router().get("/fail", () => {
    throw new Error("private SQL text");
  });
  const response = await request(
    createApp({ apiRouter: failingRouter, sessionMiddleware }),
  ).get("/api/fail");
  assert.equal(response.status, 500);
  assert.deepEqual(response.body, {
    message: "Internal server error",
    code: "INTERNAL_ERROR",
  });
});
