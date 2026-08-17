import express from 'express';
import dbPool from '../../config/db.js';
import { makeSlug, parsePositiveInt } from './common.js';

const router = express.Router();

router.get('/brands', async (req, res) => {
	try {
		const [rows] = await dbPool.query(
			`SELECT brand_id, brand_name, brand_desc, brand_logo, website
			 FROM brands
			 ORDER BY brand_name ASC`
		);
		res.json({ data: rows });
	} catch (error) {
		console.error('API /brands error:', error);
		res.status(500).json({ message: 'Failed to fetch brands' });
	}
});

router.post('/brands', async (req, res) => {
	const { brand_name, brand_desc = null, brand_logo = null, website = '', status = 1, slug } = req.body;
	if (!brand_name) return res.status(400).json({ message: 'brand_name is required' });

	try {
		const [result] = await dbPool.query(
			'INSERT INTO brands (brand_name, brand_desc, brand_logo, website, status, slug) VALUES (?, ?, ?, ?, ?, ?)',
			[brand_name, brand_desc, brand_logo, website, status, slug || makeSlug(brand_name)]
		);
		res.status(201).json({ message: 'Brand created', data: { brand_id: result.insertId } });
	} catch (error) {
		console.error('API POST /brands error:', error);
		res.status(500).json({ message: 'Failed to create brand' });
	}
});

router.put('/brands/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid brand id' });

	const { brand_name, brand_desc = null, brand_logo = null, website = '', status = 1, slug } = req.body;
	if (!brand_name) return res.status(400).json({ message: 'brand_name is required' });

	try {
		const [result] = await dbPool.query(
			'UPDATE brands SET brand_name = ?, brand_desc = ?, brand_logo = ?, website = ?, status = ?, slug = ? WHERE brand_id = ?',
			[brand_name, brand_desc, brand_logo, website, status, slug || makeSlug(brand_name), id]
		);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Brand not found' });
		res.json({ message: 'Brand updated' });
	} catch (error) {
		console.error('API PUT /brands/:id error:', error);
		res.status(500).json({ message: 'Failed to update brand' });
	}
});

router.delete('/brands/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid brand id' });

	try {
		const [result] = await dbPool.query('DELETE FROM brands WHERE brand_id = ?', [id]);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Brand not found' });
		res.json({ message: 'Brand deleted' });
	} catch (error) {
		console.error('API DELETE /brands/:id error:', error);
		res.status(500).json({ message: 'Failed to delete brand' });
	}
});

router.get('/categories', async (req, res) => {
	try {
		const [rows] = await dbPool.query(
			`SELECT category_id, category_name, category_description, image, parent_id
			 FROM product_categories
			 ORDER BY category_name ASC`
		);
		res.json({ data: rows });
	} catch (error) {
		console.error('API /categories error:', error);
		res.status(500).json({ message: 'Failed to fetch categories' });
	}
});

router.post('/categories', async (req, res) => {
	const { category_name, parent_id = null, category_description = null, image = '', status = 1, category_slug } = req.body;
	if (!category_name) return res.status(400).json({ message: 'category_name is required' });

	try {
		const [result] = await dbPool.query(
			`INSERT INTO product_categories
				(category_name, category_slug, parent_id, category_description, image, status)
			 VALUES (?, ?, ?, ?, ?, ?)`,
			[category_name, category_slug || makeSlug(category_name), parent_id, category_description, image, status]
		);
		res.status(201).json({ message: 'Category created', data: { category_id: result.insertId } });
	} catch (error) {
		console.error('API POST /categories error:', error);
		res.status(500).json({ message: 'Failed to create category' });
	}
});

router.put('/categories/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid category id' });

	const { category_name, parent_id = null, category_description = null, image = '', status = 1, category_slug } = req.body;
	if (!category_name) return res.status(400).json({ message: 'category_name is required' });

	try {
		const [result] = await dbPool.query(
			`UPDATE product_categories
			 SET category_name = ?, category_slug = ?, parent_id = ?, category_description = ?, image = ?, status = ?
			 WHERE category_id = ?`,
			[category_name, category_slug || makeSlug(category_name), parent_id, category_description, image, status, id]
		);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Category not found' });
		res.json({ message: 'Category updated' });
	} catch (error) {
		console.error('API PUT /categories/:id error:', error);
		res.status(500).json({ message: 'Failed to update category' });
	}
});

router.delete('/categories/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid category id' });

	try {
		await dbPool.query('DELETE FROM product_category_relationships WHERE category_id = ?', [id]);
		const [result] = await dbPool.query('DELETE FROM product_categories WHERE category_id = ?', [id]);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Category not found' });
		res.json({ message: 'Category deleted' });
	} catch (error) {
		console.error('API DELETE /categories/:id error:', error);
		res.status(500).json({ message: 'Failed to delete category' });
	}
});

router.get('/post-categories', async (req, res) => {
	try {
		const [rows] = await dbPool.query(
			`SELECT post_category_id, post_category_name, post_category_desc, post_category_img, category_slug
			 FROM post_categories
			 ORDER BY post_category_name ASC`
		);
		res.json({ data: rows });
	} catch (error) {
		console.error('API /post-categories error:', error);
		res.status(500).json({ message: 'Failed to fetch post categories' });
	}
});

router.post('/post-categories', async (req, res) => {
	const { post_category_name, post_category_desc = null, post_category_img = null, category_slug } = req.body;
	if (!post_category_name) return res.status(400).json({ message: 'post_category_name is required' });

	try {
		const [result] = await dbPool.query(
			`INSERT INTO post_categories (post_category_name, post_category_desc, post_category_img, category_slug)
			 VALUES (?, ?, ?, ?)`,
			[post_category_name, post_category_desc, post_category_img, category_slug || makeSlug(post_category_name)]
		);
		res.status(201).json({ message: 'Post category created', data: { post_category_id: result.insertId } });
	} catch (error) {
		console.error('API POST /post-categories error:', error);
		res.status(500).json({ message: 'Failed to create post category' });
	}
});

router.put('/post-categories/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid post category id' });

	const { post_category_name, post_category_desc = null, post_category_img = null, category_slug } = req.body;
	if (!post_category_name) return res.status(400).json({ message: 'post_category_name is required' });

	try {
		const [result] = await dbPool.query(
			`UPDATE post_categories
			 SET post_category_name = ?, post_category_desc = ?, post_category_img = ?, category_slug = ?
			 WHERE post_category_id = ?`,
			[post_category_name, post_category_desc, post_category_img, category_slug || makeSlug(post_category_name), id]
		);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Post category not found' });
		res.json({ message: 'Post category updated' });
	} catch (error) {
		console.error('API PUT /post-categories/:id error:', error);
		res.status(500).json({ message: 'Failed to update post category' });
	}
});

router.delete('/post-categories/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid post category id' });

	try {
		await dbPool.query('DELETE FROM post_category_relationships WHERE category_id = ?', [id]);
		const [result] = await dbPool.query('DELETE FROM post_categories WHERE post_category_id = ?', [id]);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Post category not found' });
		res.json({ message: 'Post category deleted' });
	} catch (error) {
		console.error('API DELETE /post-categories/:id error:', error);
		res.status(500).json({ message: 'Failed to delete post category' });
	}
});

router.get('/posts', async (req, res) => {
	const page = parsePositiveInt(req.query.page, 1);
	const limit = Math.min(parsePositiveInt(req.query.limit, 10), 50);
	const offset = (page - 1) * limit;

	try {
		const [countRows] = await dbPool.query(`SELECT COUNT(*) AS total FROM posts WHERE post_status = 'published'`);
		const [rows] = await dbPool.query(
			`SELECT post_id, post_title, post_slug, post_excerpt, post_featured_image, post_date, post_views
			 FROM posts
			 WHERE post_status = 'published'
			 ORDER BY post_date DESC
			 LIMIT ? OFFSET ?`,
			[limit, offset]
		);

		const total = countRows[0]?.total || 0;
		res.json({ data: rows, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
	} catch (error) {
		console.error('API /posts error:', error);
		res.status(500).json({ message: 'Failed to fetch posts' });
	}
});

router.get('/posts/:slug', async (req, res) => {
	const slug = (req.params.slug || '').toString().trim();
	if (!slug) return res.status(400).json({ message: 'Invalid post slug' });

	try {
		const [rows] = await dbPool.query(
			`SELECT post_id, post_title, post_slug, post_content, post_excerpt, post_featured_image, post_date, post_modified, post_views
			 FROM posts
			 WHERE post_slug = ?
			 LIMIT 1`,
			[slug]
		);
		if (rows.length === 0) return res.status(404).json({ message: 'Post not found' });

		const post = rows[0];
		const [categoryRows] = await dbPool.query(
			`SELECT pc.post_category_id, pc.post_category_name, pc.category_slug
			 FROM post_categories pc
			 JOIN post_category_relationships pcr ON pcr.category_id = pc.post_category_id
			 WHERE pcr.post_id = ?
			 ORDER BY pc.post_category_name ASC`,
			[post.post_id]
		);

		res.json({ data: { ...post, categories: categoryRows } });
	} catch (error) {
		console.error('API /posts/:slug error:', error);
		res.status(500).json({ message: 'Failed to fetch post' });
	}
});

router.post('/posts', async (req, res) => {
	const {
		post_title,
		post_content,
		post_excerpt = null,
		post_status = 'draft',
		post_featured_image = null,
		post_author_id = null,
		post_type = null,
		post_type_id = 1,
		category_ids = [],
	} = req.body;

	if (!post_title || !post_content) return res.status(400).json({ message: 'post_title and post_content are required' });

	const slug = makeSlug(post_title);
	try {
		const [result] = await dbPool.query(
			`INSERT INTO posts
				(post_title, post_slug, post_content, post_excerpt, post_status, post_featured_image,
				 post_author_id, post_date, post_modified, post_type, post_type_id)
			 VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?, ?)`,
			[post_title, slug, post_content, post_excerpt, post_status, post_featured_image, post_author_id, post_type, post_type_id]
		);

		const postId = result.insertId;
		if (Array.isArray(category_ids) && category_ids.length > 0) {
			for (const categoryId of category_ids) {
				await dbPool.query('INSERT INTO post_category_relationships (post_id, category_id) VALUES (?, ?)', [postId, categoryId]);
			}
		}

		res.status(201).json({ message: 'Post created', data: { post_id: postId, post_slug: slug } });
	} catch (error) {
		console.error('API POST /posts error:', error);
		res.status(500).json({ message: 'Failed to create post' });
	}
});

router.put('/posts/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid post id' });

	const {
		post_title,
		post_content,
		post_excerpt = null,
		post_status = 'draft',
		post_featured_image = null,
		post_author_id = null,
		post_type = null,
		post_type_id = 1,
		category_ids,
	} = req.body;

	if (!post_title || !post_content) return res.status(400).json({ message: 'post_title and post_content are required' });

	const slug = makeSlug(post_title);
	try {
		const [result] = await dbPool.query(
			`UPDATE posts
			 SET post_title = ?, post_slug = ?, post_content = ?, post_excerpt = ?, post_status = ?,
			     post_featured_image = ?, post_author_id = ?, post_modified = NOW(), post_type = ?, post_type_id = ?
			 WHERE post_id = ?`,
			[post_title, slug, post_content, post_excerpt, post_status, post_featured_image, post_author_id, post_type, post_type_id, id]
		);

		if (result.affectedRows === 0) return res.status(404).json({ message: 'Post not found' });

		if (Array.isArray(category_ids)) {
			await dbPool.query('DELETE FROM post_category_relationships WHERE post_id = ?', [id]);
			for (const categoryId of category_ids) {
				await dbPool.query('INSERT INTO post_category_relationships (post_id, category_id) VALUES (?, ?)', [id, categoryId]);
			}
		}

		res.json({ message: 'Post updated', data: { post_id: id, post_slug: slug } });
	} catch (error) {
		console.error('API PUT /posts/:id error:', error);
		res.status(500).json({ message: 'Failed to update post' });
	}
});

router.delete('/posts/:id', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	if (!id) return res.status(400).json({ message: 'Invalid post id' });

	try {
		await dbPool.query('DELETE FROM post_category_relationships WHERE post_id = ?', [id]);
		const [result] = await dbPool.query('DELETE FROM posts WHERE post_id = ?', [id]);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Post not found' });
		res.json({ message: 'Post deleted' });
	} catch (error) {
		console.error('API DELETE /posts/:id error:', error);
		res.status(500).json({ message: 'Failed to delete post' });
	}
});

router.patch('/posts/:id/image', async (req, res) => {
	const id = parsePositiveInt(req.params.id, 0);
	const post_featured_image = (req.body.post_featured_image || '').toString().trim();
	if (!id || !post_featured_image) {
		return res.status(400).json({ message: 'post id and post_featured_image are required' });
	}

	try {
		const [result] = await dbPool.query(
			'UPDATE posts SET post_featured_image = ?, post_modified = NOW() WHERE post_id = ?',
			[post_featured_image, id]
		);
		if (result.affectedRows === 0) return res.status(404).json({ message: 'Post not found' });
		res.json({ message: 'Post featured image updated' });
	} catch (error) {
		console.error('API PATCH /posts/:id/image error:', error);
		res.status(500).json({ message: 'Failed to update post image' });
	}
});

export default router;
