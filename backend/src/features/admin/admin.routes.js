import express from "express";

import { requireGroups } from "../../middleware/auth.js";

const resources = {
  products: {
    table: "products",
    from: `products AS p
      LEFT JOIN brands AS b ON b.brand_id = p.product_brand_id
      LEFT JOIN product_categories AS c ON c.category_id = p.product_cat_id`,
    idColumn: "product_id",
    idSql: "p.product_id",
    orderBy: "p.product_id DESC",
    select: `p.product_id AS id, p.product_name AS name, p.product_sku AS sku,
      p.product_price AS price, p.product_sale_price AS salePrice,
      p.product_stock_qty AS stock, p.product_status AS status,
      p.product_brand_id AS brandId, b.brand_name AS brand,
      p.product_cat_id AS categoryId, c.category_name AS category,
      p.product_short_desc AS excerpt, p.product_long_desc AS description,
      p.product_img AS image, p.product_updated AS updatedAt`,
    editable: {
      name: ["product_name", "string"], sku: ["product_sku", "nullableString"],
      price: ["product_price", "number"], salePrice: ["product_sale_price", "nullableNumber"],
      stock: ["product_stock_qty", "integer"], status: ["product_status", "integer"],
      brandId: ["product_brand_id", "integer"], categoryId: ["product_cat_id", "integer"],
      excerpt: ["product_short_desc", "nullableString"], description: ["product_long_desc", "string"],
      image: ["product_img", "nullableString"],
    },
  },
  categories: {
    table: "product_categories", from: "product_categories AS c",
    idColumn: "category_id", idSql: "c.category_id", orderBy: "c.category_name ASC",
    select: `c.category_id AS id, c.category_name AS name, c.category_slug AS slug,
      c.parent_id AS parentId, c.category_description AS description,
      c.image, c.status`,
    editable: {
      name: ["category_name", "string"], slug: ["category_slug", "nullableString"],
      parentId: ["parent_id", "nullableInteger"], description: ["category_description", "nullableString"],
      image: ["image", "string"], status: ["status", "string"],
    },
  },
  brands: {
    table: "brands", from: "brands AS b", idColumn: "brand_id", idSql: "b.brand_id",
    orderBy: "b.brand_name ASC",
    select: `b.brand_id AS id, b.brand_name AS name, b.slug, b.brand_desc AS description,
      b.brand_logo AS image, b.website, b.status`,
    editable: {
      name: ["brand_name", "string"], slug: ["slug", "nullableString"],
      description: ["brand_desc", "nullableString"], image: ["brand_logo", "nullableString"],
      website: ["website", "string"], status: ["status", "string"],
    },
  },
  posts: {
    table: "posts", from: "posts AS p", idColumn: "post_id", idSql: "p.post_id",
    orderBy: "p.post_id DESC",
    select: `p.post_id AS id, p.post_title AS title, p.post_slug AS slug,
      p.post_status AS status, p.post_excerpt AS excerpt, p.post_content AS content,
      p.post_featured_image AS image, p.post_views AS views,
      p.post_date AS createdAt, p.post_modified AS updatedAt`,
    editable: {
      title: ["post_title", "string"], slug: ["post_slug", "string"],
      status: ["post_status", "string"], excerpt: ["post_excerpt", "nullableString"],
      content: ["post_content", "string"], image: ["post_featured_image", "nullableString"],
    },
  },
  "post-categories": {
    table: "post_categories", from: "post_categories AS pc",
    idColumn: "post_category_id", idSql: "pc.post_category_id",
    orderBy: "pc.post_category_name ASC",
    select: `pc.post_category_id AS id, pc.post_category_name AS name,
      pc.category_slug AS slug, pc.post_category_desc AS description,
      pc.post_category_img AS image`,
    editable: {
      name: ["post_category_name", "string"], slug: ["category_slug", "string"],
      description: ["post_category_desc", "string"], image: ["post_category_img", "nullableString"],
    },
  },
  orders: {
    table: "orders", from: "orders AS o LEFT JOIN users AS u ON u.user_id = o.uid",
    idColumn: "id", idSql: "o.id", orderBy: "o.id DESC",
    select: `o.id, o.uid AS userId, u.user_name AS customer, o.order_total AS total,
      o.payment_method AS paymentMethod, o.order_status AS orderStatus,
      o.shipping_status AS shippingStatus, o.tracking_number AS trackingNumber,
      o.shipping_name AS shippingName, o.shipping_address AS shippingAddress,
      o.shipping_city AS shippingCity, o.shipping_country AS shippingCountry,
      o.shipping_zipcode AS shippingZipcode, o.notes, o.created AS createdAt,
      o.modified AS updatedAt`,
    editable: {
      orderStatus: ["order_status", "string"], shippingStatus: ["shipping_status", "string"],
      trackingNumber: ["tracking_number", "nullableString"],
    },
  },
  users: {
    table: "users", from: "users AS u LEFT JOIN user_groups AS g ON g.user_group_id = u.user_group_id",
    idColumn: "user_id", idSql: "u.user_id", orderBy: "u.user_id DESC",
    select: `u.user_id AS id, u.user_name AS username, u.user_email AS email,
      u.first_name AS firstName, u.last_name AS lastName, u.user_state AS state,
      u.user_group_id AS groupId, g.user_group_name AS groupName,
      u.user_joined AS joinedAt, u.user_updated AS updatedAt, u.last_login AS lastLogin,
      u.profile_img AS image`,
    editable: {
      firstName: ["first_name", "string"], lastName: ["last_name", "string"],
      state: ["user_state", "integer"], groupId: ["user_group_id", "integer"],
      image: ["profile_img", "nullableString"],
    },
  },
};

const dependentDeletes = {
  products: [
    ["DELETE FROM cart_items WHERE product_id = ?"],
    ["DELETE FROM wishlist_items WHERE product_id = ?"],
  ],
  orders: [["DELETE FROM order_items WHERE order_id = ?"]],
  posts: [["DELETE FROM post_category_relationships WHERE post_id = ?"]],
  "post-categories": [["DELETE FROM post_category_relationships WHERE category_id = ?"]],
};

function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function normalizeValue(value, type) {
  if (type.startsWith("nullable") && (value === "" || value === null)) return null;
  if (type === "string" || type === "nullableString") {
    if (typeof value !== "string") throw new TypeError("must be a string");
    return value.trim();
  }
  const number = Number(value);
  if (!Number.isFinite(number)) throw new TypeError("must be a number");
  if (type === "integer" || type === "nullableInteger") {
    if (!Number.isSafeInteger(number)) throw new TypeError("must be an integer");
  }
  return number;
}

async function readRecord(pool, resource, id) {
  const [rows] = await pool.query(
    `SELECT ${resource.select} FROM ${resource.from} WHERE ${resource.idSql} = ? LIMIT 1`,
    [id],
  );
  return rows[0] ?? null;
}

function isReferenceConflict(error) {
  return error?.code === "ER_ROW_IS_REFERENCED_2"
    || error?.code === "ER_NO_REFERENCED_ROW_2"
    || error?.errno === 1451
    || error?.errno === 1452;
}

async function deleteRecord(pool, resourceName, resource, id) {
  const cleanup = dependentDeletes[resourceName];
  if (!cleanup) {
    const [result] = await pool.query(
      `DELETE FROM \`${resource.table}\` WHERE \`${resource.idColumn}\` = ?`,
      [id],
    );
    return result.affectedRows;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (const [sql] of cleanup) await connection.query(sql, [id]);
    const [result] = await connection.query(
      `DELETE FROM \`${resource.table}\` WHERE \`${resource.idColumn}\` = ?`,
      [id],
    );
    await connection.commit();
    return result.affectedRows;
  } catch (error) {
    try { await connection.rollback(); } catch { /* Preserve the delete error. */ }
    throw error;
  } finally {
    connection.release();
  }
}

export function createAdminRouter({ pool }) {
  const router = express.Router();
  router.use(requireGroups("ADMIN", "SHOP-MANAGER"));

  router.get("/:resource", async (req, res) => {
    const resource = resources[req.params.resource];
    if (!resource) return res.status(404).json({ message: "Management resource not found", code: "NOT_FOUND" });
    const [rows] = await pool.query(
      `SELECT ${resource.select} FROM ${resource.from} ORDER BY ${resource.orderBy} LIMIT 200`,
    );
    return res.json({ data: rows });
  });

  router.get("/:resource/:id", async (req, res) => {
    const resource = resources[req.params.resource];
    const id = parseId(req.params.id);
    if (!resource || !id) return res.status(404).json({ message: "Management record not found", code: "NOT_FOUND" });
    const record = await readRecord(pool, resource, id);
    if (!record) return res.status(404).json({ message: "Management record not found", code: "NOT_FOUND" });
    return res.json({ data: record });
  });

  router.patch("/:resource/:id", async (req, res) => {
    const resource = resources[req.params.resource];
    const id = parseId(req.params.id);
    if (!resource || !id) return res.status(404).json({ message: "Management record not found", code: "NOT_FOUND" });

    const entries = Object.entries(req.body ?? {});
    if (entries.length === 0) return res.status(400).json({ message: "At least one editable field is required", code: "VALIDATION_ERROR" });
    const assignments = [];
    const values = [];
    try {
      for (const [field, value] of entries) {
        const definition = resource.editable[field];
        if (!definition) return res.status(400).json({ message: `${field} is not editable`, code: "VALIDATION_ERROR" });
        assignments.push(`\`${definition[0]}\` = ?`);
        values.push(normalizeValue(value, definition[1]));
      }
    } catch (error) {
      return res.status(400).json({ message: error.message, code: "VALIDATION_ERROR" });
    }

    const [result] = await pool.query(
      `UPDATE \`${resource.table}\` SET ${assignments.join(", ")} WHERE \`${resource.idColumn}\` = ?`,
      [...values, id],
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: "Management record not found", code: "NOT_FOUND" });
    const record = await readRecord(pool, resource, id);
    return res.json({ data: record });
  });

  router.delete("/:resource/:id", async (req, res) => {
    const resourceName = req.params.resource;
    const resource = resources[resourceName];
    const id = parseId(req.params.id);
    if (!resource || !id) return res.status(404).json({ message: "Management record not found", code: "NOT_FOUND" });
    if (resourceName === "users" && req.session.auth.userId === id) {
      return res.status(409).json({ message: "You cannot delete your own signed-in account", code: "SELF_DELETE_FORBIDDEN" });
    }

    try {
      const affectedRows = await deleteRecord(pool, resourceName, resource, id);
      if (affectedRows === 0) return res.status(404).json({ message: "Management record not found", code: "NOT_FOUND" });
      return res.json({ data: { id } });
    } catch (error) {
      if (isReferenceConflict(error)) {
        return res.status(409).json({
          message: "This record is still used by other data and cannot be deleted",
          code: "RESOURCE_IN_USE",
        });
      }
      throw error;
    }
  });

  return router;
}
