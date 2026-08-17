import { apiRequest } from '../apiClient.js';

export const cartApi = {
	get: (userId) => apiRequest(`/users/${userId}/cart`),
	addItem: (userId, payload) => apiRequest(`/users/${userId}/cart`, { method: 'POST', body: payload }),
	updateItem: (userId, itemId, quantity) =>
		apiRequest(`/users/${userId}/cart/items/${itemId}`, {
			method: 'PUT',
			body: { quantity },
		}),
	removeItem: (userId, itemId) => apiRequest(`/users/${userId}/cart/items/${itemId}`, { method: 'DELETE' }),
	clear: (userId) => apiRequest(`/users/${userId}/cart`, { method: 'DELETE' }),
};

export const wishlistApi = {
	list: (userId) => apiRequest(`/users/${userId}/wishlists`),
	create: (userId, payload) => apiRequest(`/users/${userId}/wishlists`, { method: 'POST', body: payload }),
	listItems: (userId, wishlistId) => apiRequest(`/users/${userId}/wishlists/${wishlistId}/items`),
	addItem: (userId, wishlistId, product_id) =>
		apiRequest(`/users/${userId}/wishlists/${wishlistId}/items`, {
			method: 'POST',
			body: { product_id },
		}),
	removeItem: (userId, wishlistId, productId) =>
		apiRequest(`/users/${userId}/wishlists/${wishlistId}/items/${productId}`, { method: 'DELETE' }),
	removeWishlist: (userId, wishlistId) =>
		apiRequest(`/users/${userId}/wishlists/${wishlistId}`, { method: 'DELETE' }),
};

export const ordersApi = {
	checkout: (userId, payload) => apiRequest(`/users/${userId}/checkout`, { method: 'POST', body: payload }),
	list: (userId) => apiRequest(`/users/${userId}/orders`),
	getById: (userId, orderId) => apiRequest(`/users/${userId}/orders/${orderId}`),
};
