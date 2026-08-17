import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const sourceDirectory = path.dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = path.resolve(sourceDirectory, "../../migrations");

const requiredTables = new Set([
  "schema_migrations",
  "sessions",
  "carts",
  "cart_items",
]);

const requiredIndexes = new Set([
  "carts.uq_carts_user",
  "carts.uq_carts_guest",
  "cart_items.uq_cart_product",
]);

const requiredForeignKeys = new Set([
  "carts.fk_carts_users",
  "cart_items.fk_cart_items_cart",
  "cart_items.fk_cart_items_product",
  "order_items.fk_order_items_products",
]);

const requiredColumns = new Set([
  "order_items.product_name",
  "order_items.product_image",
]);

function createConnection() {
  return mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number.parseInt(process.env.DB_PORT || "3306", 10),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "eshoplabor",
    multipleStatements: true,
  });
}

async function migrationFiles() {
  const entries = await fs.readdir(migrationsDirectory, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name)
    .sort();
}

async function hasMigrationTable(connection) {
  const [rows] = await connection.query(
    `SELECT 1
     FROM information_schema.tables
     WHERE table_schema = DATABASE() AND table_name = 'schema_migrations'`,
  );
  return rows.length > 0;
}

async function migrate(connection) {
  const files = await migrationFiles();
  let migrationTableExists = await hasMigrationTable(connection);

  for (const name of files) {
    if (migrationTableExists) {
      const [applied] = await connection.query(
        "SELECT 1 FROM `schema_migrations` WHERE `name` = ?",
        [name],
      );
      if (applied.length > 0) {
        console.log(`Skipped ${name}`);
        continue;
      }
    }

    const sql = await fs.readFile(path.join(migrationsDirectory, name), "utf8");
    await connection.query(sql);
    migrationTableExists = true;
    await connection.query("INSERT INTO `schema_migrations` (`name`) VALUES (?)", [
      name,
    ]);
    console.log(`Applied ${name}`);
  }
}

function missingRequirements(rows, expected) {
  const found = new Set(rows.map((row) => `${row.table_name}.${row.constraint_name ?? row.index_name}`));
  return [...expected].filter((requirement) => !found.has(requirement));
}

async function verify(connection) {
  const [tableRows] = await connection.query(
    `SELECT table_name AS table_name
     FROM information_schema.tables
     WHERE table_schema = DATABASE()
       AND table_name IN ('schema_migrations', 'sessions', 'carts', 'cart_items')`,
  );
  const foundTables = new Set(tableRows.map((row) => row.table_name));
  const missingTables = [...requiredTables].filter((name) => !foundTables.has(name));

  const [indexRows] = await connection.query(
    `SELECT DISTINCT table_name AS table_name, index_name AS index_name
     FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND non_unique = 0
       AND (
         (table_name = 'carts' AND index_name IN ('uq_carts_user', 'uq_carts_guest'))
         OR (table_name = 'cart_items' AND index_name = 'uq_cart_product')
       )`,
  );
  const missingIndexes = missingRequirements(indexRows, requiredIndexes);

  const [columnRows] = await connection.query(
    `SELECT table_name AS table_name, column_name AS column_name
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'order_items'
       AND column_name IN ('product_name', 'product_image')`,
  );
  const foundColumns = new Set(columnRows.map((row) => `${row.table_name}.${row.column_name}`));
  const missingColumns = [...requiredColumns].filter((name) => !foundColumns.has(name));

  const [foreignKeyRows] = await connection.query(
    `SELECT tc.table_name AS table_name, tc.constraint_name AS constraint_name,
            rc.delete_rule AS delete_rule
     FROM information_schema.table_constraints AS tc
     INNER JOIN information_schema.referential_constraints AS rc
       ON rc.constraint_schema = tc.constraint_schema
      AND rc.constraint_name = tc.constraint_name
     WHERE tc.table_schema = DATABASE()
       AND tc.constraint_type = 'FOREIGN KEY'
       AND (
         (tc.table_name = 'carts' AND tc.constraint_name = 'fk_carts_users')
         OR (tc.table_name = 'cart_items' AND tc.constraint_name IN ('fk_cart_items_cart', 'fk_cart_items_product'))
         OR (tc.table_name = 'order_items' AND tc.constraint_name = 'fk_order_items_products')
       )`,
  );
  const missingForeignKeys = missingRequirements(foreignKeyRows, requiredForeignKeys);
  const orderItemProductForeignKey = foreignKeyRows.find((row) => (
    row.table_name === "order_items" && row.constraint_name === "fk_order_items_products"
  ));
  const invalidDeleteRules = orderItemProductForeignKey?.delete_rule === "SET NULL"
    ? []
    : ["order_items.fk_order_items_products ON DELETE SET NULL"];
  const missing = [
    ...missingTables.map((name) => `table ${name}`),
    ...missingIndexes.map((name) => `unique key ${name}`),
    ...missingColumns.map((name) => `column ${name}`),
    ...missingForeignKeys.map((name) => `foreign key ${name}`),
    ...invalidDeleteRules.map((name) => `foreign key rule ${name}`),
  ];

  if (missing.length > 0) {
    throw new Error(`Database verification failed: missing ${missing.join(", ")}`);
  }

  console.log("Database verification passed.");
}

async function main() {
  const connection = await createConnection();
  try {
    if (process.argv.includes("--verify")) {
      await verify(connection);
    } else {
      await migrate(connection);
    }
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
