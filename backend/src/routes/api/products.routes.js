import express from 'express';
import dbPool from '../../config/db.js';
import { parsePositiveInt } from './common.js';

const router = express.Router();

router.get('/products', async (req, res) => {
	const page = parsePositiveInt(req.query.page, 1);
	const limit = Math.min(parsePositiveInt(req.query.limit, 12), 50);
	const offset = (page - 1) * limit;
	const search = (req.query.search || '').toString().trim();

	try {
		const whereParts = [];
		const params = [];
		if (search) {
			whereParts.push('(product_name LIKE ? OR product_short_desc LIKE ?)');
			params.push(`%${search}%`, `%${search}%`);
		}
		const whereClause = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

		const [countRows] = await dbPool.query(`SELECT COUNT(*) AS total FROM products ${whereClause}`, params);
		const [rows] = await dbPool.query(
			`SELECT product_id, product_name, product_short_desc, product_price, product_sale_price,
			        product_img, product_stock_qty, product_brand_id, product_cat_id
			 FROM products
			 ${whereClause}
			 ORDER BY product_id DESC
			 LIMIT ? OFFSET ?`,
			[...params, limit, offset]
		);

		const total = countRows[0]?.total || 0;
		res.json({ data: rows, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
	} catch (error) {
		console.error('API /products error:', error);
		res.status(500).json({ message: 'Failed to fetch products' });
	}
});

router.get('/products/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid product id' });

	try {
		const [rows] = await dbPool.query(
			`SELECT p.product_id, p.product_name, p.product_long_desc, p.product_short_desc,
			        p.product_price, p.product_sale_price, p.product_img, p.product_stock_qty,
			        p.product_sku, p.product_brand_id, p.product_cat_id,
			        b.brand_name, c.category_name
			 FROM products p
			 LEFT JOIN brands b ON b.brand_id = p.product_brand_id
			 LEFT JOIN product_categories c ON c.category_id = p.product_cat_id
			 WHERE p.product_id = ?
			 LIMIT 1`,
			[id]
		);

		if (rows.length === 0) return res.status(404).json({ message: 'Product not found' });
		res.json({ data: rows[0] });
	} catch (error) {
		console.error('API /products/:id error:', error);
		res.status(500).json({ message: 'Failed to fetch product' });
	}
});

router.post('/products', async (req, res) => {
	const {
		product_name,
		product_long_desc,
		product_short_desc = null,
		product_price,
		product_sale_price = null,
		product_img = null,
		product_stock_qty = 0,
		product_brand_id,
		product_cat_id,
		product_sku = null,
		product_status = 1,
	} = req.body;

	if (!product_name || !product_long_desc || product_price === undefined || !product_brand_id || !product_cat_id) {
		return res.status(400).json({
			message: 'product_name, product_long_desc, product_price, product_brand_id, and product_cat_id are required',
		});
	}

	try {
		const [result] = await dbPool.query(
			`INSERT INTO products
				(product_name, product_long_desc, product_short_desc, product_price, product_sale_price, product_img,
				 product_stock_qty, product_brand_id, product_cat_id, product_sku, product_status, product_created, product_updated)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
			[
				product_name,
				product_long_desc,
				product_short_desc,
				product_price,
				product_sale_price,
				product_img,
				product_stock_qty,
				product_brand_id,
				product_cat_id,
				product_sku,
				product_status,
			]
		);
		res.status(201).json({ message: 'Product created', data: { product_id: result.insertId } });
	} catch (error) {
		console.error('API POST /products error:', error);
		res.status(500).json({ message: 'Failed to create product' });
	}
});

router.put('/products/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid product id' });

	const {
		product_name,
		product_long_desc,
		product_short_desc = null,
		product_price,
		product_sale_price = null,
		product_img = null,
		product_stock_qty = 0,
		product_brand_id,
		product_cat_id,
		product_sku = null,
		product_status = 1,
	} = req.body;

	if (!product_name || !product_long_desc || product_price === undefined || !product_brand_id || !product_cat_id) {
		return res.status(400).json({
			message: 'product_name, product_long_desc, product_price, product_brand_id, and product_cat_id are required',
		});
	}

	try {
		const [result] = await dbPool.query(
			`UPDATE products
			 SET product_name = ?, product_long_desc = ?, product_short_desc = ?, product_price = ?,
			     product_sale_price = ?, product_img = ?, product_stock_qty = ?, product_brand_id = ?,
			     product_cat_id = ?, product_sku = ?, product_status = ?, product_updated = NOW()
			 WHERE product_id = ?`,
			[
				product_name,
				product_long_desc,
				product_short_desc,
				product_price,
				product_sale_price,
				product_img,
				product_stock_qty,
				product_brand_id,
				product_cat_id,
				product_sku,
				product_status,
				id,
			]
		);

		if (result.affectedRows === 0) return res.status(404).json({ message: 'Product not found' });
		res.json({ message: 'Product updated' });
	} catch (error) {
		console.error('API PUT /products/:id error:', error);
		res.status(500).json({ message: 'Failed to update product' });
	}
});

router.delete('/products/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid product id' });

	try {
		const [result] = await dbPool.query('DELETE FROM products WHERE product_id = ?', [id]);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Product not found' });
		res.json({ message: 'Product deleted' });
	} catch (error) {
		console.error('API DELETE /products/:id error:', error);
		res.status(500).json({ message: 'Failed to delete product' });
	}
});

router.patch('/products/:id/image', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	const product_img = (req.body.product_img || '').toString().trim();
	if (!id || !product_img) return res.status(400).json({ message: 'product id and product_img are required' });

	try {
		const [result] = await dbPool.query(
			'UPDATE products SET product_img = ?, product_updated = NOW() WHERE product_id = ?',
			[product_img, id]
		);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Product not found' });
		res.json({ message: 'Product image updated' });
	} catch (error) {
		console.error('API PATCH /products/:id/image error:', error);
		res.status(500).json({ message: 'Failed to update product image' });
	}
});

export default router;
