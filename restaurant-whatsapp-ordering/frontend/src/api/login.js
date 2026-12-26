import axiosClient from './axiosClient';

export const checkSetup = () => axiosClient.get('/auth/check-setup');

export const registerSuperAdmin = (data) => axiosClient.post('/auth/register-super-admin', data);

export const loginUser = (credentials) => axiosClient.post('/auth/login', credentials);

export const logoutUser = () => axiosClient.post('/auth/logout');

export const getCurrentUser = () => axiosClient.get('/auth/me');

export const changePassword = (data) => axiosClient.put('/auth/change-password', data);

export const forgotPassword = (email) => axiosClient.post('/auth/forgot-password', { email });

export const resetPassword = (token, password) =>
  axiosClient.post(`/auth/reset-password/${encodeURIComponent(token)}`, { password });

const loginApi = {
  checkSetup,
  registerSuperAdmin,
  loginUser,
  logoutUser,
  getCurrentUser,
  changePassword,
  forgotPassword,
  resetPassword
};

export default loginApi;
