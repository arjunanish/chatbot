import axiosClient from './axiosClient';

export const getStats = () => axiosClient.get('/super-admin/stats');

export const getRestaurants = () => axiosClient.get('/super-admin/restaurants');

export const getRestaurantById = (id) => axiosClient.get(`/super-admin/restaurants/${id}`);

export const createRestaurant = (data) => axiosClient.post('/super-admin/restaurants', data);

export const updateRestaurant = (id, data) => axiosClient.put(`/super-admin/restaurants/${id}`, data);

export const deleteRestaurant = (id) => axiosClient.delete(`/super-admin/restaurants/${id}`);

export const addPayment = (id, data) => axiosClient.post(`/super-admin/restaurants/${id}/payments`, data);

export const toggleSuspend = (id) => axiosClient.post(`/super-admin/restaurants/${id}/toggle-suspend`);

const superAdminApi = {
  getStats,
  getRestaurants,
  getRestaurantById,
  createRestaurant,
  updateRestaurant,
  deleteRestaurant,
  addPayment,
  toggleSuspend
};

export default superAdminApi;
