import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getDashboardStats, getSettings, toggleBot } from '../api/restaurantApi';

const DashboardPage = () => {
  const [stats, setStats] = useState({
    todayOrdersCount: 0,
    pendingOrdersCount: 0,
    preparingOrdersCount: 0,
    completedOrdersCount: 0,
    todayRevenue: 0,
    recentOrders: []
  });

  const [currency, setCurrency] = useState('₹');
  const [isBotActive, setIsBotActive] = useState(false);
  const [togglingBot, setTogglingBot] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboardData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    setError('');

    try {
      const [statsRes, settingsRes] = await Promise.all([
        getDashboardStats(),
        getSettings()
      ]);

      if (statsRes.data?.data?.stats) {
        setStats(statsRes.data.data.stats);
      }

      const settingsObj = settingsRes.data?.data?.settings;
      if (typeof settingsObj?.isBotActive === 'boolean') {
        setIsBotActive(settingsObj.isBotActive);
      }

      const backendCurrency = settingsObj?.currency;
      if (backendCurrency && backendCurrency.trim() !== '40') {
        setCurrency(backendCurrency);
      } else {
        setCurrency('₹');
      }
    } catch (err) {
      setError('Unable to load latest dashboard metrics.');
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();

    // Listen to socket events for instantaneous dashboard synchronization
    const handleSync = () => fetchDashboardData();
    const handleBotSync = (e) => {
      if (typeof e?.detail?.isBotActive === 'boolean') {
        setIsBotActive(e.detail.isBotActive);
      }
    };
    window.addEventListener('order_sync', handleSync);
    window.addEventListener('bot_status_sync', handleBotSync);

    return () => {
      window.removeEventListener('order_sync', handleSync);
      window.removeEventListener('bot_status_sync', handleBotSync);
    };
  }, []);

  const handleToggleBot = async () => {
    setTogglingBot(true);
    setError('');
    try {
      const res = await toggleBot(!isBotActive);
      const updated = Boolean(res.data?.data?.isBotActive);
      setIsBotActive(updated);
      window.dispatchEvent(new CustomEvent('bot_status_sync', { detail: { isBotActive: updated } }));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update chatbot status.');
    } finally {
      setTogglingBot(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'pending': return 'badge-pending';
      case 'confirmed': return 'badge-confirmed';
      case 'preparing': return 'badge-preparing';
      case 'ready': return 'badge-ready';
      case 'out_for_delivery': return 'badge-delivery';
      case 'delivered': return 'badge-delivered';
      case 'cancelled': return 'badge-cancelled';
      default: return 'badge-default';
    }
  };

  if (loading) {
    return (
      <div className="card">
        <h3>Loading Restaurant Metrics...</h3>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: '700' }}>📊 Operations Dashboard</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Live overview of today's WhatsApp orders and store activity
          </p>
        </div>
        <button
          onClick={() => fetchDashboardData(true)}
          disabled={refreshing}
          className="btn-primary"
          style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
        >
          {refreshing ? 'Refreshing...' : '🔄 Refresh Now'}
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {/* Prominent WhatsApp Chatbot ON / OFF Control Card */}
      <div
        className="card"
        style={{
          marginBottom: '1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          borderLeft: `5px solid ${isBotActive ? '#10b981' : '#ef4444'}`,
          backgroundColor: isBotActive ? '#f0fdf4' : '#fef2f2'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <strong style={{ fontSize: '1.05rem', color: '#0f172a' }}>
              🤖 WhatsApp Ordering Chatbot:
            </strong>
            <span
              className="status-badge"
              style={{
                backgroundColor: isBotActive ? '#dcfce7' : '#fee2e2',
                color: isBotActive ? '#166534' : '#991b1b',
                fontWeight: '700'
              }}
            >
              {isBotActive ? '🟢 ON (Accepting Orders)' : '🔴 OFF (Closed)'}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.85rem', color: '#475569' }}>
            {isBotActive
              ? 'Customers messaging on WhatsApp can browse your menu and place orders.'
              : 'Online ordering is paused. Incoming WhatsApp messages will not start orders.'}
          </p>
        </div>

        <button
          type="button"
          disabled={togglingBot}
          onClick={handleToggleBot}
          className="btn-primary"
          style={{
            backgroundColor: isBotActive ? '#dc2626' : '#16a34a',
            padding: '0.6rem 1.25rem',
            fontWeight: '700',
            minWidth: '175px'
          }}
        >
          {togglingBot
            ? 'Updating...'
            : isBotActive
              ? 'Turn Chatbot OFF'
              : 'Turn Chatbot ON'}
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '1.25rem',
        marginBottom: '2rem'
      }}>
        <div className="kpi-card" style={{ borderLeft: '4px solid #3b82f6' }}>
          <span className="kpi-title">Today's Revenue</span>
          <div className="kpi-value">{currency}{(stats.todayRevenue || 0).toLocaleString()}</div>
          <span className="kpi-subtitle">Completed & active orders</span>
        </div>

        <div className="kpi-card" style={{ borderLeft: '4px solid #f59e0b' }}>
          <span className="kpi-title">Pending Orders</span>
          <div className="kpi-value" style={{ color: '#d97706' }}>{stats.pendingOrdersCount}</div>
          <span className="kpi-subtitle">Requires immediate action</span>
        </div>

        <div className="kpi-card" style={{ borderLeft: '4px solid #8b5cf6' }}>
          <span className="kpi-title">Kitchen / Preparing</span>
          <div className="kpi-value" style={{ color: '#7c3aed' }}>{stats.preparingOrdersCount}</div>
          <span className="kpi-subtitle">Currently in progress</span>
        </div>

        <div className="kpi-card" style={{ borderLeft: '4px solid #10b981' }}>
          <span className="kpi-title">Delivered Today</span>
          <div className="kpi-value" style={{ color: '#059669' }}>{stats.completedOrdersCount}</div>
          <span className="kpi-subtitle">Fulfilled orders</span>
        </div>

        <div className="kpi-card" style={{ borderLeft: '4px solid #64748b' }}>
          <span className="kpi-title">Total Orders Today</span>
          <div className="kpi-value">{stats.todayOrdersCount}</div>
          <span className="kpi-subtitle">Since midnight</span>
        </div>
      </div>

      {/* Recent Orders Section */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '600' }}>🕒 Recent Orders</h3>
          <Link to="/orders" style={{ color: 'var(--primary)', fontWeight: '600', fontSize: '0.9rem' }}>
            View All Orders &rarr;
          </Link>
        </div>

        {stats.recentOrders.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem 0' }}>
            No orders placed yet today.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Type</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Placed At</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentOrders.map((order) => (
                  <tr key={order._id}>
                    <td>
                      <strong style={{ color: 'var(--primary)' }}>{order.orderNumber}</strong>
                    </td>
                    <td>
                      <div>{order.customerName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{order.customerPhone}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.85rem' }}>
                        {order.items.map((it, idx) => (
                          <span key={idx}>
                            {it.name} x{it.quantity}
                            {idx < order.items.length - 1 ? ', ' : ''}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span style={{
                        textTransform: 'capitalize',
                        fontSize: '0.8rem',
                        fontWeight: '600',
                        color: order.orderType === 'delivery' ? '#2563eb' : '#059669'
                      }}>
                        {order.orderType === 'delivery' ? '🛵 Delivery' : '🥡 Pickup'}
                      </span>
                    </td>
                    <td>
                      <strong>{currency}{order.total}</strong>
                    </td>
                    <td>
                      <span className={`status-badge ${getStatusBadgeClass(order.orderStatus)}`}>
                        {order.orderStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td>
                      <Link
                        to={`/orders`}
                        style={{
                          fontSize: '0.8rem',
                          backgroundColor: '#f1f5f9',
                          padding: '0.35rem 0.65rem',
                          borderRadius: '4px',
                          fontWeight: '600'
                        }}
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;