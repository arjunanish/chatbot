import axiosClient from './axiosClient';

// Categories
export const getCategories = (params = { all: true }) =>
  axiosClient.get('/categories', { params });

export const createCategory = (data) => axiosClient.post('/categories', data);

export const updateCategory = (id, data) => axiosClient.put(`/categories/${id}`, data);

export const deleteCategory = (id) => axiosClient.delete(`/categories/${id}`);

// Menu Items
export const getMenuItems = (params = { all: true }) =>
  axiosClient.get('/menu', { params });

export const createMenuItem = (data) => axiosClient.post('/menu', data);

export const updateMenuItem = (id, data) => axiosClient.put(`/menu/${id}`, data);

export const deleteMenuItem = (id) => axiosClient.delete(`/menu/${id}`);

// Orders & Dashboard
export const getDashboardStats = () => axiosClient.get('/orders/dashboard-stats');

export const getOrderHistory = (date) =>
  axiosClient.get('/orders/history', { params: date ? { date } : {} });

export const getOrders = (params = {}) => axiosClient.get('/orders', { params });

export const getOrderById = (id) => axiosClient.get(`/orders/${id}`);

export const updateOrderStatus = (orderId, data) =>
  axiosClient.patch(`/orders/${orderId}/status`, data);

// Customers
export const getCustomers = (params = {}) => axiosClient.get('/customers', { params });

export const updateCustomer = (id, data) => axiosClient.put(`/customers/${id}`, data);

// Restaurant Settings & Bot Control
export const getSettings = () => axiosClient.get('/settings');

export const updateSettings = (data) => axiosClient.put('/settings', data);

export const toggleBot = (isBotActive = undefined) =>
  axiosClient.put('/restaurant/toggle-bot', isBotActive !== undefined ? { isBotActive } : {});

const restaurantApi = {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  getDashboardStats,
  getOrderHistory,
  getOrders,
  getOrderById,
  updateOrderStatus,
  getCustomers,
  updateCustomer,
  getSettings,
  updateSettings,
  toggleBot
};

export default restaurantApi;
