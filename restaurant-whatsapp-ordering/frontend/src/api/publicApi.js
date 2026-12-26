import axios from 'axios';

const getPublicBaseUrl = () => {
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

// Dedicated unauthenticated Axios instance so public customer requests never interfere with admin auth
const publicAxios = axios.create({
  baseURL: getPublicBaseUrl(),
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 15000
});

export const getPublicRestaurantMenu = (restaurantId) =>
  publicAxios.get(`/public/restaurant/${restaurantId}/menu`);

export const createPublicOrder = (orderPayload) =>
  publicAxios.post('/public/orders', orderPayload);

const publicApi = {
  getPublicRestaurantMenu,
  createPublicOrder
};

export default publicApi;
