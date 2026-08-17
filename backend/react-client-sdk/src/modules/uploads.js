import { apiRequest } from '../apiClient.js';

function buildUploadForm(file, fieldName = 'image') {
	const form = new FormData();
	form.append(fieldName, file);
	return form;
}

export const uploadsApi = {
	uploadProductImage: (file) =>
		apiRequest('/uploads/products', { method: 'POST', body: buildUploadForm(file) }),
	uploadPostImage: (file) =>
		apiRequest('/uploads/posts', { method: 'POST', body: buildUploadForm(file) }),
	uploadUserImage: (file) =>
		apiRequest('/uploads/users', { method: 'POST', body: buildUploadForm(file) }),
};
