import { apiRequest, toQuery } from '../apiClient.js';

export const productsApi = {
	list: (params = {}) => apiRequest(`/products${toQuery(params)}`),
	getById: (id) => apiRequest(`/products/${id}`),
	create: (payload) => apiRequest('/products', { method: 'POST', body: payload }),
	update: (id, payload) => apiRequest(`/products/${id}`, { method: 'PUT', body: payload }),
	remove: (id) => apiRequest(`/products/${id}`, { method: 'DELETE' }),
	updateImage: (id, product_img) =>
		apiRequest(`/products/${id}/image`, {
			method: 'PATCH',
			body: { product_img },
		}),
};
