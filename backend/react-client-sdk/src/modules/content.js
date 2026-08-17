import { apiRequest, toQuery } from '../apiClient.js';

export const brandsApi = {
	list: () => apiRequest('/brands'),
	create: (payload) => apiRequest('/brands', { method: 'POST', body: payload }),
	update: (id, payload) => apiRequest(`/brands/${id}`, { method: 'PUT', body: payload }),
	remove: (id) => apiRequest(`/brands/${id}`, { method: 'DELETE' }),
};

export const categoriesApi = {
	list: () => apiRequest('/categories'),
	create: (payload) => apiRequest('/categories', { method: 'POST', body: payload }),
	update: (id, payload) => apiRequest(`/categories/${id}`, { method: 'PUT', body: payload }),
	remove: (id) => apiRequest(`/categories/${id}`, { method: 'DELETE' }),
};

export const postCategoriesApi = {
	list: () => apiRequest('/post-categories'),
	create: (payload) => apiRequest('/post-categories', { method: 'POST', body: payload }),
	update: (id, payload) => apiRequest(`/post-categories/${id}`, { method: 'PUT', body: payload }),
	remove: (id) => apiRequest(`/post-categories/${id}`, { method: 'DELETE' }),
};

export const postsApi = {
	list: (params = {}) => apiRequest(`/posts${toQuery(params)}`),
	getBySlug: (slug) => apiRequest(`/posts/${slug}`),
	create: (payload) => apiRequest('/posts', { method: 'POST', body: payload }),
	update: (id, payload) => apiRequest(`/posts/${id}`, { method: 'PUT', body: payload }),
	remove: (id) => apiRequest(`/posts/${id}`, { method: 'DELETE' }),
	updateImage: (id, post_featured_image) =>
		apiRequest(`/posts/${id}/image`, {
			method: 'PATCH',
			body: { post_featured_image },
		}),
};
