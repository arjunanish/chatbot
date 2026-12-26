import axiosClient from './axiosClient';

// DeliveryBoy Portal APIs (strictly assigned orders only)
export const getMyOrders = () => axiosClient.get('/delivery/my-orders');
export const getDeliveryOrders = getMyOrders;

export const updateDeliveryOrderStatus = (orderId, status) =>
  axiosClient.patch(`/delivery/orders/${orderId}/status`, { status });

// RestaurantAdmin DeliveryBoy Management APIs (/api/delivery-boys & assignment)
export const getDeliveryBoys = () => axiosClient.get('/delivery-boys');

export const createDeliveryBoy = (data) => axiosClient.post('/delivery-boys', data);

export const toggleDeliveryBoyActive = (id) =>
  axiosClient.put(`/delivery-boys/${id}/toggle-status`);

export const deleteDeliveryBoy = (id) => axiosClient.delete(`/delivery-boys/${id}`);

export const assignOrderDeliveryBoy = (orderId, deliveryBoyId) =>
  axiosClient.patch(`/delivery/orders/${orderId}/assign`, { deliveryBoyId });

const deliveryApi = {
  getMyOrders,
  getDeliveryOrders,
  updateDeliveryOrderStatus,
  getDeliveryBoys,
  createDeliveryBoy,
  toggleDeliveryBoyActive,
  deleteDeliveryBoy,
  assignOrderDeliveryBoy
};

export default deliveryApi;
