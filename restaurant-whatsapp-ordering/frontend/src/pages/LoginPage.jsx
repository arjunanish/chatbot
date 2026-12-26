import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, getRoleDashboardRoute } from '../context/AuthContext';
import { checkSetup, loginUser, registerSuperAdmin } from '../api/login';

const LoginPage = () => {
  const [hasSuperAdmin, setHasSuperAdmin] = useState(null); // null = checking
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Login Form
  const [loginForm, setLoginForm] = useState({
    identifier: '',
    password: ''
  });

  // Super Admin Registration Form (Only used once)
  const [registerForm, setRegisterForm] = useState({
    name: '',
    username: '',
    email: '',
    phone: '',
    password: ''
  });

  const { user, isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  const isStrongPassword = (pwd) => typeof pwd === 'string' && STRONG_PASSWORD_REGEX.test(pwd);

  // Detect query param reason for logout (e.g. ?reason=inactivity or ?reason=expired)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('reason') === 'inactivity') {
      setError('You have been logged out due to 30 minutes of inactivity. Please sign in again.');
    } else if (params.get('reason') === 'expired') {
      setError('Your session has expired. Please sign in again.');
    } else if (params.get('reason') === 'deactivated') {
      setError('Your account has been deactivated by the restaurant administrator.');
    }
  }, []);

  // If already logged in, redirect to respective dashboard (/superadmin, /admin, or /delivery)
  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getRoleDashboardRoute(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  // Check if system has a Super Admin onboarded
  useEffect(() => {
    const checkSetupStatus = async () => {
      try {
        const res = await checkSetup();
        const exists = !!(res.data?.data?.hasSuperAdmin);
        setHasSuperAdmin(exists);
      } catch (err) {
        setHasSuperAdmin(true); // Fallback to login
      }
    };

    checkSetupStatus();
  }, []);

  // Handle Standard Login
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const newTabId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem('tabSessionId', newTabId);

      const res = await loginUser({
        identifier: loginForm.identifier,
        password: loginForm.password,
        tabSessionId: newTabId
      });

      const { user: loggedInUser, restaurant, tabSessionId } = res.data.data;
      login(loggedInUser, restaurant || null, tabSessionId || newTabId);

      navigate(getRoleDashboardRoute(loggedInUser.role), { replace: true });
    } catch (err) {
      if (err.response?.data?.code === 'SUBSCRIPTION_EXPIRED') {
        navigate('/subscription-expired', { state: err.response.data.data });
      } else {
        setError(err.response?.data?.message || 'Invalid username/email or password.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Super Admin Initial Registration
  const handleRegisterSuperAdminSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!isStrongPassword(registerForm.password)) {
      setError('Password must be at least 8 characters long and contain at least 1 uppercase letter, 1 lowercase letter, and 1 number.');
      return;
    }

    setLoading(true);

    try {
      const newTabId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem('tabSessionId', newTabId);

      const res = await registerSuperAdmin({ ...registerForm, tabSessionId: newTabId });
      const { user: newUser, tabSessionId } = res.data.data;
      login(newUser, null, tabSessionId || newTabId);
      navigate('/superadmin', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to register Super Admin account.');
    } finally {
      setLoading(false);
    }
  };

  if (hasSuperAdmin === null) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        backgroundColor: '#f1f5f9'
      }}>
        <div style={{ color: '#64748b', fontSize: '0.95rem' }}>Loading portal...</div>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      backgroundColor: '#f1f5f9',
      padding: '1.25rem'
    }}>
      <div className="card" style={{ width: '100%', maxWidth: '440px', padding: '2.25rem 2rem' }}>
        {/* Header Icon & Brand */}
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{
            width: '52px',
            height: '52px',
            backgroundColor: '#2563eb',
            color: '#fff',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.6rem',
            margin: '0 auto 0.75rem'
          }}>
            🍽️
          </div>
          <h2 style={{ fontSize: '1.45rem', color: 'var(--text-main)', margin: '0 0 0.25rem' }}>
            {hasSuperAdmin === false ? 'Super Admin Setup' : 'Restaurant Portal'}
          </h2>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {hasSuperAdmin === false
              ? 'Software Owner Initial Configuration'
              : 'Sign in to access your dashboard'}
          </span>
        </div>

        {error && <div className="alert-error" style={{ marginBottom: '1.25rem' }}>{error}</div>}
        {success && <div className="alert-success" style={{ marginBottom: '1.25rem' }}>{success}</div>}

        {/* ================= VIEW 1: SUPER ADMIN REGISTRATION (ONCE) ================= */}
        {hasSuperAdmin === false ? (
          <form onSubmit={handleRegisterSuperAdminSubmit}>
            <div className="form-group" style={{ marginBottom: '0.85rem' }}>
              <label>Full Name *</label>
              <input
                type="text"
                required
                value={registerForm.name}
                onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })}
                placeholder="Owner Full Name"
              />
            </div>

            <div className="form-group" style={{ marginBottom: '0.85rem' }}>
              <label>Admin Username *</label>
              <input
                type="text"
                required
                value={registerForm.username}
                onChange={(e) => setRegisterForm({ ...registerForm, username: e.target.value })}
                placeholder="e.g. superadmin"
              />
            </div>

            <div className="form-group" style={{ marginBottom: '0.85rem' }}>
              <label>Email Address *</label>
              <input
                type="email"
                required
                value={registerForm.email}
                onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                placeholder="owner@software.com"
              />
            </div>

            <div className="form-group" style={{ marginBottom: '0.85rem' }}>
              <label>WhatsApp Contact Phone *</label>
              <input
                type="text"
                required
                value={registerForm.phone}
                onChange={(e) => setRegisterForm({ ...registerForm, phone: e.target.value })}
                placeholder="+919876543210"
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label>Password (min 8 characters, uppercase, lowercase, number) *</label>
              <input
                type="password"
                required
                minLength={8}
                value={registerForm.password}
                onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{ width: '100%', padding: '0.75rem' }}
            >
              {loading ? 'Creating Account...' : 'Register Super Admin & Launch'}
            </button>
          </form>
        ) : (
          /* ================= VIEW 2: STANDARD LOGIN ================= */
          <form onSubmit={handleLoginSubmit}>
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label>Username or Email Address</label>
              <input
                type="text"
                required
                value={loginForm.identifier}
                onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                placeholder="Enter username or email"
              />
            </div>

            <div className="form-group" style={{ marginBottom: '0.5rem' }}>
              <label>Password</label>
              <input
                type="password"
                required
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                placeholder="••••••••"
              />
            </div>

            <div style={{ textAlign: 'right', marginBottom: '1.25rem' }}>
              <Link
                to="/forgot-password"
                style={{
                  color: 'var(--primary)',
                  fontSize: '0.82rem',
                  fontWeight: '600'
                }}
              >
                Forgot Password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{ width: '100%', padding: '0.75rem' }}
            >
              {loading ? 'Authenticating...' : 'Sign In to Portal'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default LoginPage;
