import express from "express";
import dbPool from "../../config/db.js";

const router = express.Router();

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function paginate(data, page, limit, total) {
  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

function imageUrl(req, path, legacyResource) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  if (legacyResource && !path.includes("/")) {
    return `${req.protocol}://${req.get("host")}/uploads/legacy/${legacyResource}/${path}`;
  }
  return `${req.protocol}://${req.get("host")}/uploads/${path}`;
}

function mapProduct(row, req) {
  const price = Number(row.product_sale_price || row.product_price || 0);

  return {
    id: row.product_id,
    name: row.product_name,
    price,
    regularPrice: Number(row.product_price || 0),
    salePrice: row.product_sale_price ? Number(row.product_sale_price) : null,
    category: row.category_name || row.product_cat_id || "uncategorized",
    categoryId: row.product_cat_id,
    brand: row.brand_name || null,
    brandId: row.product_brand_id,
    image: imageUrl(req, row.product_img, "products"),
    description: row.product_long_desc || row.product_short_desc || "",
    excerpt: row.product_short_desc || "",
    sku: row.product_sku || "",
    stock: Number(row.product_stock_qty || 0),
    inStock: Number(row.product_stock_qty || 0) > 0,
  };
}

function mapPost(row, req) {
  return {
    id: row.post_id,
    title: row.post_title,
    slug: row.post_slug,
    excerpt: row.post_excerpt || "",
    body: row.post_content || "",
    image: imageUrl(req, row.post_featured_image, "blog"),
    date: row.post_date,
    modified: row.post_modified,
    views: Number(row.post_views || 0),
    categories: row.categories || [],
  };
}

function mapBrand(row, req) {
  return {
    id: row.brand_id,
    name: row.brand_name,
    slug: row.slug || String(row.brand_id),
    description: row.brand_desc || "",
    image: imageUrl(req, row.brand_logo, "brands"),
    website: row.website || "",
    productCount: Number(row.product_count || 0),
  };
}

async function getProductById(id) {
  const [rows] = await dbPool.query(
    `SELECT p.product_id, p.product_name, p.product_long_desc, p.product_short_desc,
		        p.product_price, p.product_sale_price, p.product_img, p.product_stock_qty,
		        p.product_sku, p.product_brand_id, p.product_cat_id,
		        b.brand_name, c.category_name
		 FROM products p
		 LEFT JOIN brands b ON b.brand_id = p.product_brand_id
		 LEFT JOIN product_categories c ON c.category_id = p.product_cat_id
		 WHERE p.product_id = ? AND p.product_status = 1
		 LIMIT 1`,
    [id],
  );

  return rows[0] || null;
}

router.get("/", (req, res) => {
  res.json({
    ok: true,
    name: "practice-api",
    message: "Simple MySQL-backed API for Vite and React practice projects",
    endpoints: [
      "GET /api/health",
      "GET /api/products",
      "GET /api/products/:id",
      "GET /api/categories",
      "GET /api/brands",
      "GET /api/posts",
      "GET /api/posts/:slug",
      "GET /api/users",
      "GET /api/cart",
      "POST /api/cart/items",
      "PATCH /api/cart/items/:itemId",
      "DELETE /api/cart/items/:itemId",
      "DELETE /api/cart",
    ],
  });
});

router.get("/health", async (req, res) => {
  try {
    await dbPool.query("SELECT 1");
    res.json({ ok: true, service: "practice-api", database: "connected" });
  } catch (error) {
    res
      .status(500)
      .json({ ok: false, service: "practice-api", database: "disconnected" });
  }
});

router.get("/products", async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1);
  const limit = Math.min(parsePositiveInt(req.query.limit, 12), 50);
  const offset = (page - 1) * limit;
  const search = (req.query.search || "").toString().trim();
  const category = (req.query.category || "").toString().trim();
  const brand = (req.query.brand || "").toString().trim();

  try {
    const whereParts = ["p.product_status = 1"];
    const params = [];

    if (search) {
      whereParts.push(
        "(p.product_name LIKE ? OR p.product_short_desc LIKE ? OR p.product_long_desc LIKE ?)",
      );
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (category) {
      whereParts.push(
        "(c.category_slug = ? OR c.category_name = ? OR p.product_cat_id = ?)",
      );
      params.push(category, category, category);
    }

    if (brand) {
      whereParts.push(
        "(b.slug = ? OR b.brand_name = ? OR p.product_brand_id = ?)",
      );
      params.push(brand, brand, brand);
    }

    const whereClause = whereParts.length
      ? `WHERE ${whereParts.join(" AND ")}`
      : "";

    const [countRows] = await dbPool.query(
      `SELECT COUNT(*) AS total
			 FROM products p
			 LEFT JOIN product_categories c ON c.category_id = p.product_cat_id
			 LEFT JOIN brands b ON b.brand_id = p.product_brand_id
			 ${whereClause}`,
      params,
    );

    const [rows] = await dbPool.query(
      `SELECT p.product_id, p.product_name, p.product_long_desc, p.product_short_desc,
			        p.product_price, p.product_sale_price, p.product_img, p.product_stock_qty,
			        p.product_sku, p.product_brand_id, p.product_cat_id,
			        b.brand_name, c.category_name
			 FROM products p
			 LEFT JOIN brands b ON b.brand_id = p.product_brand_id
			 LEFT JOIN product_categories c ON c.category_id = p.product_cat_id
			 ${whereClause}
			 ORDER BY p.product_id DESC
			 LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    const total = countRows[0]?.total || 0;
    res.json(
      paginate(
        rows.map((row) => mapProduct(row, req)),
        page,
        limit,
        total,
      ),
    );
  } catch (error) {
    console.error("API /products error:", error);
    res.status(500).json({ message: "Failed to fetch products from database" });
  }
});

router.get("/products/:id", async (req, res) => {
  const id = parsePositiveInt(req.params.id, 0);
  if (!id) return res.status(400).json({ message: "Invalid product id" });

  try {
    const product = await getProductById(id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json({ data: mapProduct(product, req) });
  } catch (error) {
    console.error("API /products/:id error:", error);
    res.status(500).json({ message: "Failed to fetch product from database" });
  }
});

router.get("/categories", async (req, res) => {
  try {
    const [rows] = await dbPool.query(
      `SELECT c.category_id, c.category_name, c.category_slug, c.category_description, c.image,
              COUNT(p.product_id) AS product_count
			 FROM product_categories c
			 LEFT JOIN products p ON p.product_cat_id = c.category_id AND p.product_status = 1
			 GROUP BY c.category_id, c.category_name, c.category_slug, c.category_description, c.image
			 ORDER BY c.category_name ASC`,
    );

    res.json({
      data: rows.map((row) => ({
        id: row.category_id,
        name: row.category_name,
        slug: row.category_slug,
        description: row.category_description || "",
        image: imageUrl(req, row.image, "categories"),
        productCount: Number(row.product_count || 0),
      })),
    });
  } catch (error) {
    console.error("API /categories error:", error);
    res
      .status(500)
      .json({ message: "Failed to fetch categories from database" });
  }
});

router.get("/brands", async (req, res) => {
  try {
    const [rows] = await dbPool.query(
      `SELECT b.brand_id, b.brand_name, b.slug, b.brand_desc, b.brand_logo, b.website,
              COUNT(p.product_id) AS product_count
       FROM brands b
       LEFT JOIN products p ON p.product_brand_id = b.brand_id AND p.product_status = 1
       GROUP BY b.brand_id, b.brand_name, b.slug, b.brand_desc, b.brand_logo, b.website
       ORDER BY b.brand_name ASC`,
    );

    res.json({ data: rows.map((row) => mapBrand(row, req)) });
  } catch (error) {
    console.error("API /brands error:", error);
    res.status(500).json({ message: "Failed to fetch brands from database" });
  }
});

router.get("/posts", async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1);
  const limit = Math.min(parsePositiveInt(req.query.limit, 10), 50);
  const offset = (page - 1) * limit;

  try {
    const [countRows] = await dbPool.query(
      `SELECT COUNT(*) AS total FROM posts WHERE post_status = 'published'`,
    );
    const [rows] = await dbPool.query(
      `SELECT post_id, post_title, post_slug, post_excerpt, post_featured_image, post_date, post_modified, post_views
			 FROM posts
			 WHERE post_status = 'published'
			 ORDER BY post_date DESC
			 LIMIT ? OFFSET ?`,
      [limit, offset],
    );

    const total = countRows[0]?.total || 0;
    res.json(
      paginate(
        rows.map((row) => mapPost(row, req)),
        page,
        limit,
        total,
      ),
    );
  } catch (error) {
    console.error("API /posts error:", error);
    res.status(500).json({ message: "Failed to fetch posts from database" });
  }
});

router.get("/posts/:slug", async (req, res) => {
  const slug = (req.params.slug || "").toString().trim();
  if (!slug) return res.status(400).json({ message: "Invalid post slug" });

  try {
    const [rows] = await dbPool.query(
      `SELECT post_id, post_title, post_slug, post_content, post_excerpt, post_featured_image,
			        post_date, post_modified, post_views
			 FROM posts
			 WHERE post_slug = ? OR post_id = ?
			 LIMIT 1`,
      [slug, Number(slug) || 0],
    );

    if (rows.length === 0)
      return res.status(404).json({ message: "Post not found" });

    const [categoryRows] = await dbPool.query(
      `SELECT pc.post_category_id, pc.post_category_name, pc.category_slug
			 FROM post_categories pc
			 JOIN post_category_relationships pcr ON pcr.category_id = pc.post_category_id
			 WHERE pcr.post_id = ?
			 ORDER BY pc.post_category_name ASC`,
      [rows[0].post_id],
    );

    res.json({
      data: mapPost(
        {
          ...rows[0],
          categories: categoryRows.map((row) => ({
            id: row.post_category_id,
            name: row.post_category_name,
            slug: row.category_slug,
          })),
        },
        req,
      ),
    });
  } catch (error) {
    console.error("API /posts/:slug error:", error);
    res.status(500).json({ message: "Failed to fetch post from database" });
  }
});

router.get("/users", async (req, res) => {
  try {
    const [rows] = await dbPool.query(
      `SELECT user_id, user_name, user_email, first_name, last_name, profile_img
			 FROM users
			 ORDER BY user_id DESC`,
    );

    res.json({
      data: rows.map((row) => ({
        user_id: row.user_id,
        name:
          [row.first_name, row.last_name].filter(Boolean).join(" ") ||
          row.user_name,
        username: row.user_name,
        email: row.user_email,
        image: imageUrl(req, row.profile_img),
      })),
    });
  } catch (error) {
    console.error("API /users error:", error);
    res.status(500).json({ message: "Failed to fetch users from database" });
  }
});

export default router;
