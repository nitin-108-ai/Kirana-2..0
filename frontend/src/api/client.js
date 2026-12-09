import axios from 'axios';

const rawBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE = rawBase.replace(/\/api$/i, '');

/**
 * Resolve backend-hosted upload paths (/uploads/...) against API_BASE in production,
 * while leaving local proxy paths, absolute URLs, and inline data/blob URIs untouched.
 */
export function resolveMediaUrl(url) {
  if (!url) return url;
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  if (url.startsWith('/uploads') && API_BASE) {
    return `${API_BASE}${url}`;
  }
  return url;
}

const api = axios.create({
  baseURL: API_BASE ? `${API_BASE}/api` : '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('kirana_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
