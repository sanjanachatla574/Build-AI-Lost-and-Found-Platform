const API_BASE = '/api';

export function getStoredToken() {
  return localStorage.getItem('findit_token') || '';
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('findit_token', token);
  } else {
    localStorage.removeItem('findit_token');
  }
}

export async function apiRequest(path, { method = 'GET', body, isFormData = false } = {}) {
  const token = getStoredToken();
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}
