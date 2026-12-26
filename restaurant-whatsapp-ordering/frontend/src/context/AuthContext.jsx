import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { getCurrentUser, logoutUser } from '../api/login';

const defaultAuthContext = {
  user: null,
  restaurant: null,
  loading: true,
  login: () => {},
  logout: async () => {},
  isAuthenticated: false,
  isSuperAdmin: false,
  isRestaurantAdmin: false,
  isDeliveryBoy: false
};

const AuthContext = createContext(defaultAuthContext);

export const normalizeFrontendRole = (role) => {
  if (!role || typeof role !== 'string') return '';
  const r = role.trim().toLowerCase();
  if (r === 'super_admin' || r === 'superadmin') return 'SuperAdmin';
  if (r === 'restaurant_admin' || r === 'restaurantadmin') return 'RestaurantAdmin';
  if (r === 'delivery_boy' || r === 'deliveryboy') return 'DeliveryBoy';
  return role;
};

export const getRoleDashboardRoute = (role) => {
  switch (normalizeFrontendRole(role)) {
    case 'SuperAdmin':
      return '/superadmin';
    case 'RestaurantAdmin':
      return '/admin';
    case 'DeliveryBoy':
      return '/delivery';
    default:
      return '/login';
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  const [loading, setLoading] = useState(true);
  const inactivityTimerRef = useRef(null);

  // 30 Minutes Inactivity Timeout
  const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;

  const logout = useCallback(async (reason = null) => {
    sessionStorage.removeItem('tabSessionId');
    try {
      await logoutUser();
    } catch (err) {
      // Proceed with client state reset even if network fails
    }
    setUser(null);
    setRestaurant(null);
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }
    const redirectUrl = reason ? `/login?reason=${reason}` : '/login';
    window.location.href = redirectUrl;
  }, []);

  // Verify HTTP-only cookie + per-tab sessionStorage ID on initial load via /api/auth/me
  useEffect(() => {
    let isMounted = true;

    const checkAuth = async () => {
      // Strict per-tab check: if this tab has no tabSessionId (e.g. URL pasted into new tab),
      // treat the user as logged out immediately without auto-logging in from shared browser cookies.
      const tabSessionId = sessionStorage.getItem('tabSessionId');
      if (!tabSessionId) {
        if (isMounted) {
          setUser(null);
          setRestaurant(null);
          setLoading(false);
        }
        return;
      }

      try {
        const res = await getCurrentUser();
        if (!isMounted) return;
        const meUser = res.data?.data?.user || null;
        if (meUser) {
          meUser.role = normalizeFrontendRole(meUser.role);
        }
        setUser(meUser);
        setRestaurant(res.data?.data?.restaurant || null);
      } catch (err) {
        if (!isMounted) return;
        sessionStorage.removeItem('tabSessionId');
        setUser(null);
        setRestaurant(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  // Idle Inactivity Auto-Logout Tracker
  useEffect(() => {
    if (!user) return;

    const resetInactivityTimer = () => {
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current);
      }
      inactivityTimerRef.current = setTimeout(() => {
        console.warn('User idle for 30 minutes. Auto-logging out for security.');
        logout('inactivity');
      }, INACTIVITY_LIMIT_MS);
    };

    const userActivityEvents = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
      'click'
    ];

    userActivityEvents.forEach((event) => {
      window.addEventListener(event, resetInactivityTimer, { passive: true });
    });

    resetInactivityTimer();

    return () => {
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current);
      }
      userActivityEvents.forEach((event) => {
        window.removeEventListener(event, resetInactivityTimer);
      });
    };
  }, [user, logout]);

  const login = (userData, restaurantData = null, tabSessionId = null) => {
    if (tabSessionId) {
      sessionStorage.setItem('tabSessionId', tabSessionId);
    }
    const normalizedUser = userData
      ? { ...userData, role: normalizeFrontendRole(userData.role) }
      : null;
    setUser(normalizedUser);
    if (restaurantData) {
      setRestaurant(restaurantData);
    }
  };

  const canonicalRole = normalizeFrontendRole(user?.role);

  return (
    <AuthContext.Provider
      value={{
        user,
        restaurant,
        loading,
        login,
        logout,
        isAuthenticated: !!user,
        isSuperAdmin: canonicalRole === 'SuperAdmin',
        isRestaurantAdmin: canonicalRole === 'RestaurantAdmin',
        isDeliveryBoy: canonicalRole === 'DeliveryBoy'
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext) || defaultAuthContext;
