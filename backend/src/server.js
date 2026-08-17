import dotenv from "dotenv";
import pool from "./config/db.js";
import { createSessionMiddleware } from "./config/session.js";
import { createUserRepository } from "./middleware/auth.js";
import apiRoutes from "./routes/api/index.js";
import { createApp } from "./app.js";

dotenv.config();

const port = Number.parseInt(process.env.PORT || "3000", 10);
const isProduction = process.env.NODE_ENV === "production";
const secret = process.env.SESSION_SECRET;

if (!secret) {
  throw new Error("SESSION_SECRET must be configured");
}

const sessionMiddleware = createSessionMiddleware({
  pool,
  secret,
  isProduction,
});
const app = createApp({
  apiRouter: apiRoutes,
  sessionMiddleware,
  userRepository: createUserRepository({ pool }),
});

if (isProduction) {
  app.set("trust proxy", 1);
}

app.listen(port, () => {
  console.log(`API server running on http://localhost:${port}`);
});
