import cors from "cors";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { AppError } from "./http/errors.js";
import { requireCsrf } from "./middleware/csrf.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsRoot = path.resolve(__dirname, "..", "uploads");

const corsOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  ...(process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(",").map((value) => value.trim())
    : []),
].filter(Boolean);

function errorHandler(error, _req, res, _next) {
  if (error instanceof AppError) {
    const response = { message: error.message, code: error.code };
    if (error.fieldErrors) {
      response.fieldErrors = error.fieldErrors;
    }
    return res.status(error.status).json(response);
  }

  console.error("Server error:", error);
  return res.status(500).json({
    message: "Internal server error",
    code: "INTERNAL_ERROR",
  });
}

export function createApp({
  apiRouter,
  sessionMiddleware,
  csrfMiddleware = requireCsrf,
  userRepository,
}) {
  if (!fs.existsSync(uploadsRoot)) {
    fs.mkdirSync(uploadsRoot, { recursive: true });
  }

  const app = express();

  if (userRepository) {
    app.locals.userRepository = userRepository;
  }

  app.use(cors({ origin: corsOrigins, credentials: true }));
  app.use(express.json());
  app.use(sessionMiddleware);
  app.use("/uploads", express.static(uploadsRoot));

  app.get("/", (_req, res) => {
    res.json({
      ok: true,
      name: "express-shop-blog-api",
      message: "Simple practice API server is running",
      apiBase: "/api",
    });
  });

  app.use("/api", csrfMiddleware, apiRouter);
  app.use((_req, _res, next) => {
    next(
      new AppError({
        status: 404,
        code: "NOT_FOUND",
        message: "Route not found",
      }),
    );
  });
  app.use(errorHandler);

  return app;
}
