import { useState, useEffect } from 'react';
import { Outlet, NavLink, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { getSettings, toggleBot } from '../api/restaurantApi';

const AdminLayout = () => {
  const { user, restaurant, logout } = useAuth();
  const { connected, newOrderAlert, dismissAlert } = useSocket();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [brandInfo, setBrandInfo] = useState({
    name: restaurant?.name || 'Restaurant Admin',
    logo: restaurant?.logo || ''
  });
  const [isBotActive, setIsBotActive] = useState(Boolean(restaurant?.isBotActive));
  const [togglingBot, setTogglingBot] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Keep browser document.title synced with logged-in Restaurant Name
  useEffect(() => {
    if (brandInfo.name) {
      document.title = `${brandInfo.name} — Admin Portal`;
    }
  }, [brandInfo.name]);

  // Sync restaurant branding & chatbot status from context, /api/settings, and socket/custom events
  useEffect(() => {
    if (restaurant?.name) {
      setBrandInfo({
        name: restaurant.name,
        logo: restaurant.logo || ''
      });
    }
    if (typeof restaurant?.isBotActive === 'boolean') {
      setIsBotActive(restaurant.isBotActive);
    }

    const loadSettings = async () => {
      try {
        const res = await getSettings();
        const s = res.data?.data?.settings;
        if (s) {
          setBrandInfo({
            name: s.restaurantName || s.name || 'Restaurant Admin',
            logo: s.logo || ''
          });
          if (typeof s.isBotActive === 'boolean') {
            setIsBotActive(s.isBotActive);
          }
        }
      } catch (e) {
        // Silent header sync fallback
      }
    };
    loadSettings();

    const handleBotSync = (e) => {
      if (typeof e?.detail?.isBotActive === 'boolean') {
        setIsBotActive(e.detail.isBotActive);
      }
    };

    const handleSettingsSync = (e) => {
      const s = e?.detail;
      if (s) {
        setBrandInfo({
          name: s.restaurantName || s.name || brandInfo.name,
          logo: s.logo !== undefined ? s.logo : brandInfo.logo
        });
      }
    };

    window.addEventListener('bot_status_sync', handleBotSync);
    window.addEventListener('restaurant_settings_sync', handleSettingsSync);
    return () => {
      window.removeEventListener('bot_status_sync', handleBotSync);
      window.removeEventListener('restaurant_settings_sync', handleSettingsSync);
    };
  }, [restaurant?.name, restaurant?.logo, restaurant?.isBotActive]);

  const handleToggleBot = async () => {
    setTogglingBot(true);
    try {
      const res = await toggleBot(!isBotActive);
      const updated = Boolean(res.data?.data?.isBotActive);
      setIsBotActive(updated);
      window.dispatchEvent(new CustomEvent('bot_status_sync', { detail: { isBotActive: updated } }));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to toggle chatbot status.');
    } finally {
      setTogglingBot(false);
    }
  };

  const handleNavClick = () => {
    setMobileOpen(false);
  };

  const renderBrandAvatar = (sizeClass = 'h-9 w-9') =>
    brandInfo.logo ? (
      <img
        src={brandInfo.logo}
        alt={brandInfo.name}
        className={`${sizeClass} shrink-0 rounded-xl border border-white/15 object-cover shadow-sm`}
      />
    ) : (
      <div
        className={`${sizeClass} flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-extrabold text-white shadow-sm`}
      >
        {brandInfo.name?.charAt(0)?.toUpperCase() || 'R'}
      </div>
    );

  return (
    <div className="app-container">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="mobile-backdrop"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Floating Real-time Order Alert Toast */}
      {newOrderAlert && (
        <div className="toast-alert" style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          backgroundColor: '#0f172a',
          color: '#fff',
          padding: '1rem 1.25rem',
          borderRadius: '8px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          borderLeft: '5px solid #10b981',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          gap: '1rem'
        }}>
          <div>
            <div style={{ fontWeight: '700', color: '#34d399' }}>🔔 New Order Received!</div>
            <div style={{ fontSize: '0.85rem' }}>
              <strong>#{newOrderAlert.orderNumber}</strong> ({newOrderAlert.customerName}) — ₹{newOrderAlert.total}
            </div>
          </div>
          <Link
            to="/orders"
            onClick={dismissAlert}
            style={{
              backgroundColor: '#2563eb',
              color: '#fff',
              padding: '0.35rem 0.65rem',
              borderRadius: '4px',
              fontSize: '0.75rem',
              fontWeight: '600'
            }}
          >
            Open
          </Link>
          <button
            onClick={dismissAlert}
            style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1rem', cursor: 'pointer' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Sidebar Navigation */}
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            {renderBrandAvatar('h-10 w-10')}
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-white" title={brandInfo.name}>
                {brandInfo.name}
              </h2>
              <span className="block text-[10px] tracking-wider text-slate-400">
                WhatsApp POS
              </span>
            </div>
          </div>
          <button
            className="sidebar-close-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/admin" onClick={handleNavClick} className={({ isActive }) => (isActive ? 'active' : '')}>
            📊 Dashboard
          </NavLink>
          <NavLink to="/orders" onClick={handleNavClick} className={({ isActive }) => (isActive ? 'active' : '')}>
            🛍️ Orders & History
          </NavLink>
          <NavLink to="/menu" onClick={handleNavClick} className={({ isActive }) => (isActive ? 'active' : '')}>
            🍽️ Menu Catalog
          </NavLink>
          <NavLink to="/customers" onClick={handleNavClick} className={({ isActive }) => (isActive ? 'active' : '')}>
            👥 Customers
          </NavLink>
          <NavLink to="/delivery-boys" onClick={handleNavClick} className={({ isActive }) => (isActive ? 'active' : '')}>
            🛵 Delivery Boys
          </NavLink>
          <NavLink to="/settings" onClick={handleNavClick} className={({ isActive }) => (isActive ? 'active' : '')}>
            ⚙️ Settings & Profile
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="min-w-0 pr-2">
            <p className="truncate text-sm font-semibold text-white">{user?.name || 'Admin'}</p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
          </div>
          <button onClick={() => logout('manual')} className="logout-btn shrink-0">
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="main-content">
        <header className="top-bar flex-wrap gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              className="hamburger-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Toggle navigation"
            >
              ☰
            </button>
            {renderBrandAvatar('h-8 w-8')}
            <div className="min-w-0">
              <h3 className="top-bar-title truncate text-base font-extrabold text-slate-900">
                {brandInfo.name}
              </h3>
              <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
                Restaurant Control Center
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Prominent Header Chatbot ON/OFF Switch */}
            <button
              type="button"
              disabled={togglingBot}
              onClick={handleToggleBot}
              title="Toggle WhatsApp Ordering Chatbot ON or OFF"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.4rem 0.85rem',
                borderRadius: '999px',
                border: '1px solid',
                borderColor: isBotActive ? '#16a34a' : '#dc2626',
                backgroundColor: isBotActive ? '#dcfce7' : '#fee2e2',
                color: isBotActive ? '#14532d' : '#7f1d1d',
                fontSize: '0.8rem',
                fontWeight: '700',
                cursor: togglingBot ? 'wait' : 'pointer'
              }}
            >
              <span>{isBotActive ? '🟢' : '🔴'}</span>
              <span>Chatbot Status: {isBotActive ? 'ON' : 'OFF'}</span>
            </button>

            <div className="flex items-center gap-1.5 text-xs font-medium">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: connected ? '#10b981' : '#ef4444' }}
              />
              <span className="text-slate-500">
                {connected ? 'Live Sync' : 'Connecting...'}
              </span>
            </div>
          </div>
        </header>

        <div className="page-body">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;
