import { apiRequest, toQuery } from '../apiClient.js';

export const healthApi = {
	check: () => apiRequest('/health'),
};

export const productsApi = {
	list: (params) => apiRequest(`/products${toQuery(params)}`),
	get: (id) => apiRequest(`/products/${id}`),
	create: (product) => apiRequest('/products', { method: 'POST', body: product }),
	update: (id, product) => apiRequest(`/products/${id}`, { method: 'PUT', body: product }),
	remove: (id) => apiRequest(`/products/${id}`, { method: 'DELETE' }),
	categories: () => apiRequest('/categories'),
};

export const postsApi = {
	list: (params) => apiRequest(`/posts${toQuery(params)}`),
	get: (slug) => apiRequest(`/posts/${slug}`),
	create: (post) => apiRequest('/posts', { method: 'POST', body: post }),
};

export const usersApi = {
	list: () => apiRequest('/users'),
};

export const cartApi = {
	get: () => apiRequest('/cart'),
	add: (productId, quantity = 1) => apiRequest('/cart', { method: 'POST', body: { productId, quantity } }),
	update: (itemId, quantity) => apiRequest(`/cart/${itemId}`, { method: 'PUT', body: { quantity } }),
	remove: (itemId) => apiRequest(`/cart/${itemId}`, { method: 'DELETE' }),
	clear: () => apiRequest('/cart', { method: 'DELETE' }),
};
