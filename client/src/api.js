// Thin fetch wrapper. Stores the login token in localStorage and attaches it
// to every request.

const TOKEN_KEY = 'mc_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// In dev, calls go to /api and Vite proxies them to the backend. In production,
// set VITE_API_BASE to your deployed API origin (e.g. https://api.yourdomain.com).
const BASE = import.meta.env.VITE_API_BASE || '';

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
