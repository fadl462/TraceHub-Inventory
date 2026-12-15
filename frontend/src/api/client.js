import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'https://tracehub-inventory-api-staging.mkaghana50.workers.dev/api';
const client = axios.create({ baseURL: API_URL, timeout: 15000 });

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('th_access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let isRefreshing = false;
let pendingQueue = [];

function processQueue(error, token = null) {
  pendingQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  pendingQueue = [];
}

function redirectToLoginPreservingRoute() {
  const { pathname, search, hash } = window.location;
  const current = `${pathname}${search}${hash}`;
  const returnTo = current && current !== '/login' ? `?returnTo=${encodeURIComponent(current)}` : '';
  window.location.assign(`/login${returnTo}`);
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config || {};
    const url = originalRequest.url || '';
    const isAuthEntryRequest = /\/auth\/(login|register|refresh|forgot-password|reset-password)(\/|$)/.test(url) || url.includes('/auth/login/verify-2fa');
    if (error.response?.status !== 401 || originalRequest._retry || isAuthEntryRequest) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => pendingQueue.push({ resolve, reject }))
        .then((token) => {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return client(originalRequest);
        });
    }

    originalRequest._retry = true;
    isRefreshing = true;
    const refreshToken = localStorage.getItem('th_refresh_token');
    if (!refreshToken) {
      localStorage.removeItem('th_access_token');
      localStorage.removeItem('th_refresh_token');
      processQueue(error, null);
      redirectToLoginPreservingRoute();
      isRefreshing = false;
      return Promise.reject(error);
    }

    try {
      const { data } = await axios.post(`${API_URL}/auth/refresh`, { refreshToken });
      if (!data?.accessToken) throw new Error('Refresh response did not include an access token.');
      localStorage.setItem('th_access_token', data.accessToken);
      processQueue(null, data.accessToken);
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
      return client(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      const status = refreshError?.response?.status;
      // A rejected/expired refresh token is a real sign-out. A timeout or 5xx
      // is not: keep the stored session and let the page offer a retry.
      if (status === 400 || status === 401 || status === 403) {
        localStorage.removeItem('th_access_token');
        localStorage.removeItem('th_refresh_token');
        redirectToLoginPreservingRoute();
      }
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default client;
