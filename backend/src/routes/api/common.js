export const ALLOWED_TABLES = new Set([
	'brands',
	'cart',
	'cart_session',
	'coupons',
	'options',
	'order_items',
	'orders',
	'post_categories',
	'post_category_relationships',
	'post_meta',
	'post_types',
	'posts',
	'product_categories',
	'product_category_relationships',
	'product_meta',
	'product_reviews',
	'product_sub_cats',
	'products',
	'user_groups',
	'user_meta',
	'user_roles',
	'users',
	'wish-list',
	'wishlist_items',
	'wishlists',
]);

export function parsePositiveInt(value, fallback) {
	const parsed = Number.parseInt(value, 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function makeSlug(value) {
	return (value || '')
		.toString()
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, '')
		.replace(/\s+/g, '-')
		.replace(/-+/g, '-');
}

export function getEffectivePrice(regularPrice, salePrice) {
	const regular = Number.parseFloat(regularPrice || 0);
	const sale = Number.parseFloat(salePrice || 0);
	return sale > 0 ? sale : regular;
}
