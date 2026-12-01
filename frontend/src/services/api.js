const configuredApiUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');
const apiBaseUrl = configuredApiUrl || `${window.location.protocol}//${window.location.hostname}:8000`;
const API = apiBaseUrl.endsWith('/api') ? apiBaseUrl : `${apiBaseUrl}/api`;

async function parseResponse(response) {
  const data = await response.json().catch(() => ({ detail: 'Unexpected server response' }));
  if (!response.ok) {
    throw new Error(data.detail || 'Request failed');
  }
  return data;
}

async function fetchApi(path, options) {
  try {
    return await fetch(`${API}${path}`, options);
  } catch {
    throw new Error(`Cannot reach the API at ${API}. Make sure the FastAPI backend is running.`);
  }
}

export async function request(path, token, options = {}) {
  const response = await fetchApi(path, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  return parseResponse(response);
}

export async function login(identifier, password) {
  const form = new URLSearchParams();
  form.set('username', identifier);
  form.set('password', password);

  const response = await fetchApi('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  return parseResponse(response);
}
