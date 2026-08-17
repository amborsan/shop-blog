import express from 'express';

const router = express.Router();

router.get('/', (req, res) => {
	res.json({
		ok: true,
		name: 'express-shop-blog-api',
		message: 'API is running',
		endpoints: [
			'/api/health',
			'/api/dashboard/summary',
			'/api/dashboard/recent',
			'/api/dashboard/management',
			'/api/uploads/products',
			'/api/uploads/posts',
			'/api/uploads/users',
			'/api/users/register',
			'/api/users/:userId/image',
			'/api/users/:userId/cart',
			'/api/users/:userId/wishlists',
			'/api/users/:userId/checkout',
			'/api/users/:userId/orders',
			'/api/tables',
			'/api/schema/:table',
			'/api/table/:table?page=1&limit=20',
			'/api/products',
			'/api/products/:id',
			'/api/products/:id/image',
			'/api/brands',
			'/api/categories',
			'/api/post-categories',
			'/api/posts',
			'/api/posts/:slug',
			'/api/posts/:id/image',
		],
	});
});

router.get('/health', (req, res) => {
	res.json({ ok: true, service: 'express-shop-blog-api' });
});

export default router;
