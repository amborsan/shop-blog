import session from "express-session";
import createMySQLStore from "express-mysql-session";

const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export function createSessionMiddleware({ pool, secret, isProduction }) {
  const MySQLStore = createMySQLStore(session);
  const store = new MySQLStore(
    {
      clearExpired: true,
      createDatabaseTable: false,
      schema: { tableName: "sessions" },
    },
    pool,
  );

  const middleware = session({
    name: "shop.sid",
    secret,
    store,
    resave: false,
    saveUninitialized: false,
    rolling: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      maxAge: SESSION_MAX_AGE,
    },
  });
  middleware.sessionStore = store;
  return middleware;
}
