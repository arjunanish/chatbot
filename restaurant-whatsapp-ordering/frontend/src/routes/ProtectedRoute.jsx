import { Navigate, Outlet } from 'react-router-dom';
import { useAuth, normalizeFrontendRole, getRoleDashboardRoute } from '../context/AuthContext';

const ProtectedRoute = ({ allowedRoles = null, requiredRole = null }) => {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontFamily: 'sans-serif' }}>
        <h2>Loading Portal...</h2>
      </div>
    );
  }

  // Strict per-tab check: must have both authenticated user and this tab's session ID
  if (!isAuthenticated || !sessionStorage.getItem('tabSessionId')) {
    return <Navigate to="/login" replace />;
  }

  const userRole = normalizeFrontendRole(user?.role);
  const rolesList = Array.isArray(allowedRoles)
    ? allowedRoles.map((r) => normalizeFrontendRole(r))
    : requiredRole
      ? [normalizeFrontendRole(requiredRole)]
      : null;

  if (rolesList && !rolesList.includes(userRole)) {
    return <Navigate to={getRoleDashboardRoute(userRole)} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
