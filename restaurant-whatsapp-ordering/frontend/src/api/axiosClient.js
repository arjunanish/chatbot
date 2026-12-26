import axios from 'axios';

// Apply global credential defaults so every Axios request includes HTTP-only cookies
axios.defaults.withCredentials = true;

const getApiBaseUrl = () => {
  const envUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) {
    return envUrl.endsWith('/api') ? envUrl : `${envUrl}/api`;
  }
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return `http://${window.location.hostname}:5000/api`;
  }
  return typeof window !== 'undefined' ? `${window.location.origin}/api` : 'http://localhost:5000/api';
};

const axiosClient = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true, // Accept Set-Cookie on login and send Cookie on /auth/me & API calls
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 15000
});

// Attach per-tab session ID header so new browser tabs cannot auto-reuse an old tab's cookie
axiosClient.interceptors.request.use(
  (config) => {
    const tabSessionId = sessionStorage.getItem('tabSessionId');
    if (tabSessionId) {
      config.headers['x-tab-session-id'] = tabSessionId;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Global response interceptor to handle 401 session expiration / missing tab session
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthMeCheck = error.config?.url?.includes('/auth/me');
    const isLoginRequest = error.config?.url?.includes('/auth/login');

    if (
      error.response &&
      error.response.status === 401 &&
      !isAuthMeCheck &&
      !isLoginRequest &&
      window.location.pathname !== '/login'
    ) {
      sessionStorage.removeItem('tabSessionId');
      window.location.href = '/login?reason=expired';
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
