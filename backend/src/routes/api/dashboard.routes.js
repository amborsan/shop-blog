import express from 'express';
import dbPool from '../../config/db.js';
import { parsePositiveInt } from './common.js';

const router = express.Router();

router.get('/dashboard/summary', async (req, res) => {
	try {
		const [usersCount] = await dbPool.query('SELECT COUNT(*) AS total FROM users');
		const [ordersCount] = await dbPool.query('SELECT COUNT(*) AS total FROM orders');
		const [productsCount] = await dbPool.query('SELECT COUNT(*) AS total FROM products');
		const [postsCount] = await dbPool.query('SELECT COUNT(*) AS total FROM posts');
		const [wishlistsCount] = await dbPool.query('SELECT COUNT(*) AS total FROM wishlists');
		const [cartItemsCount] = await dbPool.query('SELECT COUNT(*) AS total FROM cart');

		const [orderTotalRows] = await dbPool.query('SELECT COALESCE(SUM(order_total), 0) AS amount FROM orders');

		res.json({
			data: {
				users: usersCount[0].total,
				orders: ordersCount[0].total,
				products: productsCount[0].total,
				posts: postsCount[0].total,
				wishlists: wishlistsCount[0].total,
				cartItems: cartItemsCount[0].total,
				orderRevenue: Number.parseFloat(orderTotalRows[0].amount || 0),
			},
		});
	} catch (error) {
		console.error('API /dashboard/summary error:', error);
		res.status(500).json({ message: 'Failed to fetch dashboard summary' });
	}
});

router.get('/dashboard/recent', async (req, res) => {
	const limit = Math.min(parsePositiveInt(req.query.limit, 5), 50);

	try {
		const [recentOrders] = await dbPool.query(
			`SELECT o.id, o.uid, o.order_total, o.order_status, o.payment_method, o.created, u.user_name
			 FROM orders o
			 LEFT JOIN users u ON u.user_id = o.uid
			 ORDER BY o.created DESC
			 LIMIT ?`,
			[limit]
		);

		const [recentUsers] = await dbPool.query(
			`SELECT user_id, user_name, user_email, user_group_id, user_state, user_joined
			 FROM users
			 ORDER BY user_joined DESC
			 LIMIT ?`,
			[limit]
		);

		const [recentPosts] = await dbPool.query(
			`SELECT post_id, post_title, post_slug, post_status, post_date, post_modified
			 FROM posts
			 ORDER BY post_date DESC
			 LIMIT ?`,
			[limit]
		);

		res.json({ data: { orders: recentOrders, users: recentUsers, posts: recentPosts } });
	} catch (error) {
		console.error('API /dashboard/recent error:', error);
		res.status(500).json({ message: 'Failed to fetch dashboard recent data' });
	}
});

router.get('/dashboard/management', async (req, res) => {
	try {
		const [orderStatusRows] = await dbPool.query(
			`SELECT order_status, COUNT(*) AS total
			 FROM orders
			 GROUP BY order_status`
		);

		const [lowStockRows] = await dbPool.query(
			`SELECT product_id, product_name, product_stock_qty, product_price, product_img
			 FROM products
			 WHERE product_stock_qty IS NOT NULL AND product_stock_qty <= 5
			 ORDER BY product_stock_qty ASC, product_id DESC
			 LIMIT 20`
		);

		const [draftPostsRows] = await dbPool.query(
			`SELECT post_id, post_title, post_slug, post_status, post_date
			 FROM posts
			 WHERE post_status = 'draft'
			 ORDER BY post_date DESC
			 LIMIT 20`
		);

		const [activeCartsRows] = await dbPool.query(
			`SELECT user_id, COUNT(*) AS items, MAX(modified) AS last_updated
			 FROM cart
			 GROUP BY user_id
			 ORDER BY last_updated DESC
			 LIMIT 20`
		);

		res.json({
			data: {
				orderStatus: orderStatusRows,
				lowStockProducts: lowStockRows,
				draftPosts: draftPostsRows,
				activeCarts: activeCartsRows,
			},
		});
	} catch (error) {
		console.error('API /dashboard/management error:', error);
		res.status(500).json({ message: 'Failed to fetch dashboard management data' });
	}
});

export default router;
