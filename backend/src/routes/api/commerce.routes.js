import express from 'express';
import dbPool from '../../config/db.js';
import { getEffectivePrice, parsePositiveInt } from './common.js';

const router = express.Router();

router.get('/users/:userId/cart', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	if (!userId) return res.status(400).json({ message: 'Invalid user id' });

	try {
		const [rows] = await dbPool.query(
			`SELECT c.id, c.user_id, c.product_id, c.image, c.quantity, c.created, c.modified,
			        p.product_name, p.product_price, p.product_sale_price, p.product_stock_qty
			 FROM cart c
			 LEFT JOIN products p ON p.product_id = c.product_id
			 WHERE c.user_id = ?
			 ORDER BY c.id DESC`,
			[userId]
		);

		const data = rows.map((row) => {
			const unitPrice = getEffectivePrice(row.product_price, row.product_sale_price);
			return { ...row, unit_price: unitPrice, subtotal: Number((unitPrice * row.quantity).toFixed(2)) };
		});
		const total = Number(data.reduce((sum, item) => sum + Number(item.subtotal || 0), 0).toFixed(2));

		res.json({ data, summary: { items: data.length, total } });
	} catch (error) {
		console.error('API GET /users/:userId/cart error:', error);
		res.status(500).json({ message: 'Failed to fetch cart' });
	}
});

router.post('/users/:userId/cart', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	const productId = parsePositiveInt(req.body.product_id, 0);
	const quantity = parsePositiveInt(req.body.quantity, 1);
	if (!userId || !productId) return res.status(400).json({ message: 'Invalid user_id or product_id' });

	try {
		const [products] = await dbPool.query(
			'SELECT product_id, product_img FROM products WHERE product_id = ? LIMIT 1',
			[productId]
		);
		if (products.length === 0) return res.status(404).json({ message: 'Product not found' });

		const [existingRows] = await dbPool.query(
			'SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ? LIMIT 1',
			[userId, productId]
		);

		if (existingRows.length > 0) {
			const nextQty = existingRows[0].quantity + quantity;
			await dbPool.query('UPDATE cart SET quantity = ?, modified = NOW() WHERE id = ?', [nextQty, existingRows[0].id]);
			return res.json({ message: 'Cart item updated', data: { id: existingRows[0].id, quantity: nextQty } });
		}

		const [result] = await dbPool.query(
			'INSERT INTO cart (user_id, product_id, image, quantity, modified) VALUES (?, ?, ?, ?, NOW())',
			[userId, productId, products[0].product_img || '', quantity]
		);

		res.status(201).json({ message: 'Cart item added', data: { id: result.insertId } });
	} catch (error) {
		console.error('API POST /users/:userId/cart error:', error);
		res.status(500).json({ message: 'Failed to add item to cart' });
	}
});

router.put('/users/:userId/cart/items/:itemId', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	const itemId = parsePositiveInt(req.params.itemId, 0);
	const quantity = parsePositiveInt(req.body.quantity, 0);
	if (!userId || !itemId || !quantity) return res.status(400).json({ message: 'Invalid user_id, item_id, or quantity' });

	try {
		const [result] = await dbPool.query(
			'UPDATE cart SET quantity = ?, modified = NOW() WHERE id = ? AND user_id = ?',
			[quantity, itemId, userId]
		);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Cart item not found' });
		res.json({ message: 'Cart item quantity updated' });
	} catch (error) {
		console.error('API PUT /users/:userId/cart/items/:itemId error:', error);
		res.status(500).json({ message: 'Failed to update cart item' });
	}
});

router.delete('/users/:userId/cart/items/:itemId', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	const itemId = parsePositiveInt(req.params.itemId, 0);
	if (!userId || !itemId) return res.status(400).json({ message: 'Invalid user_id or item_id' });

	try {
		const [result] = await dbPool.query('DELETE FROM cart WHERE id = ? AND user_id = ?', [itemId, userId]);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Cart item not found' });
		res.json({ message: 'Cart item deleted' });
	} catch (error) {
		console.error('API DELETE /users/:userId/cart/items/:itemId error:', error);
		res.status(500).json({ message: 'Failed to delete cart item' });
	}
});

router.delete('/users/:userId/cart', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	if (!userId) return res.status(400).json({ message: 'Invalid user id' });

	try {
		await dbPool.query('DELETE FROM cart WHERE user_id = ?', [userId]);
		res.json({ message: 'Cart cleared' });
	} catch (error) {
		console.error('API DELETE /users/:userId/cart error:', error);
		res.status(500).json({ message: 'Failed to clear cart' });
	}
});

router.get('/users/:userId/wishlists', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	if (!userId) return res.status(400).json({ message: 'Invalid user id' });

	try {
		const [rows] = await dbPool.query(
			`SELECT w.wishlist_id, w.user_id, w.wishlist_name, w.created_at, COUNT(wi.product_id) AS item_count
			 FROM wishlists w
			 LEFT JOIN wishlist_items wi ON wi.wishlist_id = w.wishlist_id
			 WHERE w.user_id = ?
			 GROUP BY w.wishlist_id
			 ORDER BY w.wishlist_id DESC`,
			[userId]
		);
		res.json({ data: rows });
	} catch (error) {
		console.error('API GET /users/:userId/wishlists error:', error);
		res.status(500).json({ message: 'Failed to fetch wishlists' });
	}
});

router.post('/users/:userId/wishlists', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	const wishlistName = (req.body.wishlist_name || 'My Wishlist').toString().trim();
	if (!userId) return res.status(400).json({ message: 'Invalid user id' });

	try {
		const [result] = await dbPool.query(
			'INSERT INTO wishlists (user_id, wishlist_name, created_at) VALUES (?, ?, NOW())',
			[userId, wishlistName || 'My Wishlist']
		);
		res.status(201).json({ message: 'Wishlist created', data: { wishlist_id: result.insertId } });
	} catch (error) {
		console.error('API POST /users/:userId/wishlists error:', error);
		res.status(500).json({ message: 'Failed to create wishlist' });
	}
});

router.get('/users/:userId/wishlists/:wishlistId/items', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	const wishlistId = parsePositiveInt(req.params.wishlistId, 0);
	if (!userId || !wishlistId) return res.status(400).json({ message: 'Invalid user id or wishlist id' });

	try {
		const [wishlistRows] = await dbPool.query(
			'SELECT wishlist_id FROM wishlists WHERE wishlist_id = ? AND user_id = ? LIMIT 1',
			[wishlistId, userId]
		);
		if (wishlistRows.length === 0) return res.status(404).json({ message: 'Wishlist not found' });

		const [rows] = await dbPool.query(
			`SELECT wi.wishlist_id, wi.product_id, wi.added_at,
			        p.product_name, p.product_price, p.product_sale_price, p.product_img, p.product_stock_qty
			 FROM wishlist_items wi
			 LEFT JOIN products p ON p.product_id = wi.product_id
			 WHERE wi.wishlist_id = ?
			 ORDER BY wi.added_at DESC`,
			[wishlistId]
		);
		res.json({ data: rows });
	} catch (error) {
		console.error('API GET /users/:userId/wishlists/:wishlistId/items error:', error);
		res.status(500).json({ message: 'Failed to fetch wishlist items' });
	}
});

router.post('/users/:userId/wishlists/:wishlistId/items', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	const wishlistId = parsePositiveInt(req.params.wishlistId, 0);
	const productId = parsePositiveInt(req.body.product_id, 0);
	if (!userId || !wishlistId || !productId) {
		return res.status(400).json({ message: 'Invalid user id, wishlist id, or product id' });
	}

	try {
		const [wishlistRows] = await dbPool.query(
			'SELECT wishlist_id FROM wishlists WHERE wishlist_id = ? AND user_id = ? LIMIT 1',
			[wishlistId, userId]
		);
		if (wishlistRows.length === 0) return res.status(404).json({ message: 'Wishlist not found' });

		const [existingRows] = await dbPool.query(
			'SELECT wishlist_id, product_id FROM wishlist_items WHERE wishlist_id = ? AND product_id = ? LIMIT 1',
			[wishlistId, productId]
		);
		if (existingRows.length > 0) return res.json({ message: 'Item already in wishlist' });

		await dbPool.query('INSERT INTO wishlist_items (wishlist_id, product_id, added_at) VALUES (?, ?, NOW())', [
			wishlistId,
			productId,
		]);
		res.status(201).json({ message: 'Item added to wishlist' });
	} catch (error) {
		console.error('API POST /users/:userId/wishlists/:wishlistId/items error:', error);
		res.status(500).json({ message: 'Failed to add wishlist item' });
	}
});

router.delete('/users/:userId/wishlists/:wishlistId/items/:productId', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	const wishlistId = parsePositiveInt(req.params.wishlistId, 0);
	const productId = parsePositiveInt(req.params.productId, 0);
	if (!userId || !wishlistId || !productId) {
		return res.status(400).json({ message: 'Invalid user id, wishlist id, or product id' });
	}

	try {
		const [wishlistRows] = await dbPool.query(
			'SELECT wishlist_id FROM wishlists WHERE wishlist_id = ? AND user_id = ? LIMIT 1',
			[wishlistId, userId]
		);
		if (wishlistRows.length === 0) return res.status(404).json({ message: 'Wishlist not found' });

		const [result] = await dbPool.query('DELETE FROM wishlist_items WHERE wishlist_id = ? AND product_id = ?', [
			wishlistId,
			productId,
		]);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Wishlist item not found' });
		res.json({ message: 'Wishlist item deleted' });
	} catch (error) {
		console.error('API DELETE /users/:userId/wishlists/:wishlistId/items/:productId error:', error);
		res.status(500).json({ message: 'Failed to delete wishlist item' });
	}
});

router.delete('/users/:userId/wishlists/:wishlistId', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	const wishlistId = parsePositiveInt(req.params.wishlistId, 0);
	if (!userId || !wishlistId) return res.status(400).json({ message: 'Invalid user id or wishlist id' });

	try {
		const [wishlistRows] = await dbPool.query(
			'SELECT wishlist_id FROM wishlists WHERE wishlist_id = ? AND user_id = ? LIMIT 1',
			[wishlistId, userId]
		);
		if (wishlistRows.length === 0) return res.status(404).json({ message: 'Wishlist not found' });

		await dbPool.query('DELETE FROM wishlist_items WHERE wishlist_id = ?', [wishlistId]);
		await dbPool.query('DELETE FROM wishlists WHERE wishlist_id = ?', [wishlistId]);
		res.json({ message: 'Wishlist deleted' });
	} catch (error) {
		console.error('API DELETE /users/:userId/wishlists/:wishlistId error:', error);
		res.status(500).json({ message: 'Failed to delete wishlist' });
	}
});

router.post('/users/:userId/checkout', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	if (!userId) return res.status(400).json({ message: 'Invalid user id' });

	const {
		shipping_name,
		shipping_address,
		shipping_city,
		shipping_country,
		shipping_zipcode,
		payment_method,
		shipping_method = null,
		shipping_cost = 0,
		tax_amount = 0,
		discount_amount = 0,
		notes = null,
		coupon_id = null,
	} = req.body;

	if (!shipping_name || !shipping_address || !shipping_city || !shipping_country || !shipping_zipcode || !payment_method) {
		return res.status(400).json({
			message: 'shipping_name, shipping_address, shipping_city, shipping_country, shipping_zipcode and payment_method are required',
		});
	}

	let connection;
	try {
		connection = await dbPool.getConnection();
		await connection.beginTransaction();

		const [cartRows] = await connection.query(
			`SELECT c.product_id, c.quantity, p.product_price, p.product_sale_price
			 FROM cart c
			 JOIN products p ON p.product_id = c.product_id
			 WHERE c.user_id = ?`,
			[userId]
		);
		if (cartRows.length === 0) {
			await connection.rollback();
			return res.status(400).json({ message: 'Cart is empty' });
		}

		const items = cartRows.map((item) => {
			const unitPrice = getEffectivePrice(item.product_price, item.product_sale_price);
			return { product_id: item.product_id, quantity: item.quantity, price: unitPrice, subtotal: unitPrice * item.quantity };
		});

		const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
		const total = Number(
			(
				subtotal + Number(shipping_cost || 0) + Number(tax_amount || 0) - Number(discount_amount || 0)
			).toFixed(2)
		);

		const [orderResult] = await connection.query(
			`INSERT INTO orders
				(uid, order_total, shipping_name, shipping_address, shipping_city, shipping_country, shipping_zipcode,
				 payment_method, order_status, created, modified, shipping_status, tracking_number, shipping_method,
				 shipping_cost, tax_amount, discount_amount, notes, coupon_id)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NOW(), NOW(), 'pending', NULL, ?, ?, ?, ?, ?, ?)`,
			[
				userId,
				total,
				shipping_name,
				shipping_address,
				shipping_city,
				shipping_country,
				shipping_zipcode,
				payment_method,
				shipping_method,
				shipping_cost,
				tax_amount,
				discount_amount,
				notes,
				coupon_id,
			]
		);

		const orderId = orderResult.insertId;
		for (const item of items) {
			await connection.query(
				'INSERT INTO order_items (order_id, product_id, quantity, price, created) VALUES (?, ?, ?, ?, NOW())',
				[orderId, item.product_id, item.quantity, item.price]
			);
		}

		await connection.query('DELETE FROM cart WHERE user_id = ?', [userId]);
		await connection.commit();

		res.status(201).json({
			message: 'Checkout completed',
			data: { order_id: orderId, subtotal: Number(subtotal.toFixed(2)), total, items_count: items.length },
		});
	} catch (error) {
		if (connection) await connection.rollback();
		console.error('API POST /users/:userId/checkout error:', error);
		res.status(500).json({ message: 'Failed to checkout' });
	} finally {
		if (connection) connection.release();
	}
});

router.get('/users/:userId/orders', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	if (!userId) return res.status(400).json({ message: 'Invalid user id' });

	try {
		const [rows] = await dbPool.query(
			`SELECT o.id, o.uid, o.order_total, o.payment_method, o.order_status, o.shipping_status, o.created,
			        COUNT(oi.id) AS items_count
			 FROM orders o
			 LEFT JOIN order_items oi ON oi.order_id = o.id
			 WHERE o.uid = ?
			 GROUP BY o.id
			 ORDER BY o.id DESC`,
			[userId]
		);
		res.json({ data: rows });
	} catch (error) {
		console.error('API GET /users/:userId/orders error:', error);
		res.status(500).json({ message: 'Failed to fetch orders' });
	}
});

router.get('/users/:userId/orders/:orderId', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	const orderId = parsePositiveInt(req.params.orderId, 0);
	if (!userId || !orderId) return res.status(400).json({ message: 'Invalid user id or order id' });

	try {
		const [orderRows] = await dbPool.query('SELECT * FROM orders WHERE id = ? AND uid = ? LIMIT 1', [orderId, userId]);
		if (orderRows.length === 0) return res.status(404).json({ message: 'Order not found' });

		const [itemRows] = await dbPool.query(
			`SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.price, oi.created, p.product_name, p.product_img
			 FROM order_items oi
			 LEFT JOIN products p ON p.product_id = oi.product_id
			 WHERE oi.order_id = ?
			 ORDER BY oi.id ASC`,
			[orderId]
		);

		res.json({ data: { order: orderRows[0], items: itemRows } });
	} catch (error) {
		console.error('API GET /users/:userId/orders/:orderId error:', error);
		res.status(500).json({ message: 'Failed to fetch order details' });
	}
});

export default router;
