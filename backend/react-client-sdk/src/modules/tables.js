import { apiRequest, toQuery } from '../apiClient.js';

export const tablesApi = {
	list: () => apiRequest('/tables'),
	schema: (table) => apiRequest(`/schema/${table}`),
	rows: (table, params = {}) => apiRequest(`/table/${table}${toQuery(params)}`),
};
