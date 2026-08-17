import express from 'express';
import bcrypt from 'bcrypt';
import dbPool from '../../config/db.js';
import { parsePositiveInt } from './common.js';

const router = express.Router();

router.post('/users/register', async (req, res) => {
	const { username, email, password } = req.body;
	if (!username || !email || !password) {
		return res.status(400).json({ message: 'username, email and password are required' });
	}

	if (String(password).length < 6) {
		return res.status(400).json({ message: 'Password must be at least 6 characters' });
	}

	try {
		const [existing] = await dbPool.query(
			'SELECT user_id FROM users WHERE user_name = ? OR user_email = ? LIMIT 1',
			[username, email]
		);

		if (existing.length > 0) {
			return res.status(409).json({ message: 'Username or email already exists' });
		}

		const hashedPassword = await bcrypt.hash(String(password), 10);
		const [result] = await dbPool.query(
			`INSERT INTO users
				(user_name, user_email, user_password, user_state, user_group_id, user_joined, user_updated)
			 VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
			[username, email, hashedPassword, 1, 5]
		);

		res.status(201).json({
			message: 'User registered successfully',
			data: { user_id: result.insertId, user_name: username, user_email: email },
		});
	} catch (error) {
		console.error('API /users/register error:', error);
		res.status(500).json({ message: 'Failed to register user' });
	}
});

router.patch('/users/:userId/image', async (req, res) => {
	const userId = parsePositiveInt(req.params.userId, 0);
	const profile_img = (req.body.profile_img || '').toString().trim();

	if (!userId || !profile_img) {
		return res.status(400).json({ message: 'userId and profile_img are required' });
	}

	try {
		const [result] = await dbPool.query('UPDATE users SET profile_img = ?, user_updated = NOW() WHERE user_id = ?', [
			profile_img,
			userId,
		]);
		if (result.affectedRows === 0) {
			return res.status(404).json({ message: 'User not found' });
		}

		res.json({ message: 'User profile image updated' });
	} catch (error) {
		console.error('API PATCH /users/:userId/image error:', error);
		res.status(500).json({ message: 'Failed to update user image' });
	}
});

export default router;
