const DEFAULT_BASE_URL = 'http://localhost:3000/api';

function toQuery(params = {}) {
	const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '');
	if (entries.length === 0) return '';
	const q = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
	return `?${q}`;
}

export async function apiRequest(path, options = {}) {
	const {
		baseUrl = DEFAULT_BASE_URL,
		method = 'GET',
		body,
		headers = {},
		credentials = 'include',
	} = options;

	const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
	const finalHeaders = {
		...(isFormData ? {} : { 'Content-Type': 'application/json' }),
		...headers,
	};

	const res = await fetch(`${baseUrl}${path}`, {
		method,
		headers: finalHeaders,
		body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
		credentials,
	});

	let data = null;
	try {
		data = await res.json();
	} catch {
		data = null;
	}

	if (!res.ok) {
		const message = data?.message || `Request failed: ${res.status}`;
		const err = new Error(message);
		err.status = res.status;
		err.payload = data;
		throw err;
	}

	return data;
}

export { DEFAULT_BASE_URL, toQuery };
