import express from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsRoot = path.resolve(__dirname, '..', '..', '..', 'uploads');

const uploadFolders = {
	products: 'products',
	posts: 'posts',
	users: 'users',
};

for (const folder of Object.values(uploadFolders)) {
	const fullPath = path.join(uploadsRoot, folder);
	if (!fs.existsSync(fullPath)) {
		fs.mkdirSync(fullPath, { recursive: true });
	}
}

const uploadStorage = multer.diskStorage({
	destination: (req, file, cb) => {
		const folder = uploadFolders[req.params.resource];
		if (!folder) {
			return cb(new Error('Unsupported upload resource'));
		}
		cb(null, path.join(uploadsRoot, folder));
	},
	filename: (req, file, cb) => {
		const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
		const safeBase = path
			.basename(file.originalname || 'image', ext)
			.toLowerCase()
			.replace(/[^a-z0-9-_]/g, '-')
			.slice(0, 40);
		cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${safeBase}${ext}`);
	},
});

const uploadMiddleware = multer({
	storage: uploadStorage,
	limits: { fileSize: Number.parseInt(process.env.MAX_UPLOAD_SIZE || '5242880', 10) },
	fileFilter: (req, file, cb) => {
		if (!file.mimetype || !file.mimetype.startsWith('image/')) {
			return cb(new Error('Only image uploads are allowed'));
		}
		cb(null, true);
	},
});

router.post('/uploads/:resource', uploadMiddleware.single('image'), (req, res) => {
	const folder = uploadFolders[req.params.resource];
	if (!folder) {
		return res.status(400).json({ message: 'Unsupported upload resource' });
	}

	if (!req.file) {
		return res.status(400).json({ message: 'No file uploaded. Use multipart/form-data with field name "image"' });
	}

	const relativePath = `${folder}/${req.file.filename}`;
	res.status(201).json({
		message: 'Image uploaded',
		data: {
			resource: req.params.resource,
			filename: req.file.filename,
			path: relativePath,
			url: `${req.protocol}://${req.get('host')}/uploads/${relativePath}`,
			size: req.file.size,
			mimetype: req.file.mimetype,
		},
	});
});

export default router;
