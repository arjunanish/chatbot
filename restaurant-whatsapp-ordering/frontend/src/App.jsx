import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute from './routes/ProtectedRoute';
import AdminLayout from './layouts/AdminLayout';

import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import OrderPage from './pages/OrderPage';
import SuperAdminPage from './pages/SuperAdminPage';
import SubscriptionExpiredPage from './pages/SubscriptionExpiredPage';
import DashboardPage from './pages/DashboardPage';
import OrdersPage from './pages/OrdersPage';
import MenuPage from './pages/MenuPage';
import CustomersPage from './pages/CustomersPage';
import DeliveryBoysPage from './pages/DeliveryBoysPage';
import SettingsPage from './pages/SettingsPage';
import DeliveryDashboardPage from './pages/DeliveryDashboardPage';

import './App.css';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
            <Route path="/order/:restaurantId" element={<OrderPage />} />
            <Route path="/subscription-expired" element={<SubscriptionExpiredPage />} />

            {/* SuperAdmin Protected Portal */}
            <Route element={<ProtectedRoute allowedRoles={['SuperAdmin']} />}>
              <Route path="/superadmin" element={<SuperAdminPage />} />
              <Route path="/super-admin" element={<Navigate to="/superadmin" replace />} />
            </Route>

            {/* RestaurantAdmin Protected Portal */}
            <Route element={<ProtectedRoute allowedRoles={['RestaurantAdmin']} />}>
              <Route element={<AdminLayout />}>
                <Route path="/" element={<Navigate to="/admin" replace />} />
                <Route path="/admin" element={<DashboardPage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/menu" element={<MenuPage />} />
                <Route path="/customers" element={<CustomersPage />} />
                <Route path="/delivery-boys" element={<DeliveryBoysPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>

            {/* DeliveryBoy Protected Portal */}
            <Route element={<ProtectedRoute allowedRoles={['DeliveryBoy']} />}>
              <Route path="/delivery" element={<DeliveryDashboardPage />} />
            </Route>

            {/* Catch-all redirect */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
