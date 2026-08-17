import { apiRequest } from '../apiClient.js';

export const usersApi = {
	register: (payload) => apiRequest('/users/register', { method: 'POST', body: payload }),
	updateProfileImage: (userId, profile_img) =>
		apiRequest(`/users/${userId}/image`, {
			method: 'PATCH',
			body: { profile_img },
		}),
};
