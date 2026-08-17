import express from 'express';
import dbPool from '../../config/db.js';
import { ALLOWED_TABLES, parsePositiveInt } from './common.js';

const router = express.Router();

router.get('/tables', (req, res) => {
	res.json({ data: Array.from(ALLOWED_TABLES).sort((a, b) => a.localeCompare(b)) });
});

router.get('/schema/:table', async (req, res) => {
	const table = (req.params.table || '').toString();
	if (!ALLOWED_TABLES.has(table)) {
		return res.status(400).json({ message: 'Table is not allowed' });
	}

	try {
		const [rows] = await dbPool.query(`SHOW COLUMNS FROM \`${table}\``);
		res.json({ data: rows });
	} catch (error) {
		console.error(`API /schema/${table} error:`, error);
		res.status(500).json({ message: 'Failed to fetch table schema' });
	}
});

router.get('/table/:table', async (req, res) => {
	const table = (req.params.table || '').toString();
	const page = parsePositiveInt(req.query.page, 1);
	const limit = Math.min(parsePositiveInt(req.query.limit, 20), 100);
	const offset = (page - 1) * limit;

	if (!ALLOWED_TABLES.has(table)) {
		return res.status(400).json({ message: 'Table is not allowed' });
	}

	try {
		const [countRows] = await dbPool.query(`SELECT COUNT(*) AS total FROM \`${table}\``);

		let query = `SELECT * FROM \`${table}\` LIMIT ? OFFSET ?`;
		if (table === 'users') {
			query = `
				SELECT
					user_id,
					user_name,
					user_email,
					user_state,
					user_group_id,
					user_role_id,
					user_meta_id,
					user_joined,
					user_updated,
					last_login,
					profile_img
				FROM users
				LIMIT ? OFFSET ?`;
		}

		const [rows] = await dbPool.query(query, [limit, offset]);
		const total = countRows[0]?.total || 0;

		res.json({
			table,
			data: rows,
			pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
		});
	} catch (error) {
		console.error(`API /table/${table} error:`, error);
		res.status(500).json({ message: 'Failed to fetch table data' });
	}
});

export default router;
