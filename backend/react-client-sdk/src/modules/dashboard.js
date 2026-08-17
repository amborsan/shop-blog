import { apiRequest, toQuery } from '../apiClient.js';

export const dashboardApi = {
	getSummary: () => apiRequest('/dashboard/summary'),
	getRecent: (params = {}) => apiRequest(`/dashboard/recent${toQuery(params)}`),
	getManagement: () => apiRequest('/dashboard/management'),
};
