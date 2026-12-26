import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { getMyOrders, updateDeliveryOrderStatus } from '../api/deliveryApi';
import { changePassword } from '../api/login';

const DeliveryDashboardPage = () => {
  const { user, restaurant, logout } = useAuth();
  const { connected } = useSocket();

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'settings'
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });

  // Settings / Change Password state
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState({ type: '', text: '' });

  const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  const currency = restaurant?.currency && restaurant.currency !== '40' ? restaurant.currency : '₹';

  const fetchOrders = async () => {
    try {
      const res = await getMyOrders();
      setOrders(res.data?.data?.orders || []);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to load your assigned deliveries.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();

    const handleSync = () => fetchOrders();
    window.addEventListener('order_sync', handleSync);
    window.addEventListener('order_status_sync', handleSync);
    return () => {
      window.removeEventListener('order_sync', handleSync);
      window.removeEventListener('order_status_sync', handleSync);
    };
  }, []);

  const showFeedback = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 4500);
  };

  const handleStatusUpdate = async (orderId, nextStatus) => {
    setUpdatingId(orderId);
    try {
      const res = await updateDeliveryOrderStatus(orderId, nextStatus);
      const updated = res.data?.data?.order;
      setOrders((prev) => prev.map((o) => (o._id === orderId ? updated : o)));
      showFeedback('success', `Order #${updated.orderNumber} marked as ${nextStatus.replace(/_/g, ' ')}.`);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to update order status.');
    } finally {
      setUpdatingId('');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwMessage({ type: '', text: '' });

    if (!STRONG_PASSWORD_REGEX.test(pwForm.newPassword)) {
      setPwMessage({
        type: 'error',
        text: 'Password must be at least 8 characters with uppercase, lowercase, and a number.'
      });
      return;
    }

    if (pwForm.newPassword !== pwForm.confirmNewPassword) {
      setPwMessage({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    setPwSaving(true);
    try {
      await changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword
      });
      setPwMessage({ type: 'success', text: 'Password updated successfully!' });
      setPwForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
    } catch (err) {
      setPwMessage({ type: 'error', text: err.response?.data?.message || 'Failed to update password.' });
    } finally {
      setPwSaving(false);
    }
  };

  const activeDeliveries = orders.filter((o) => o.orderStatus !== 'delivered');
  const completedDeliveries = orders.filter((o) => o.orderStatus === 'delivered');

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f1f5f9' }}>
      {/* Top Bar */}
      <header style={{
        backgroundColor: '#0f172a',
        color: '#fff',
        padding: '1rem 1.5rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.75rem'
      }}>
        <div>
          <h1 style={{ fontSize: '1.2rem', fontWeight: '700', margin: 0 }}>
            🛵 Delivery Partner Portal
          </h1>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            {restaurant?.name || 'Restaurant'} • {user?.name} (@{user?.username})
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            fontSize: '0.8rem',
            color: connected ? '#34d399' : '#f87171'
          }}>
            ● {connected ? 'Live' : 'Connecting'}
          </span>

          <button
            onClick={() => logout('manual')}
            style={{
              backgroundColor: '#ef4444',
              color: '#fff',
              border: 'none',
              padding: '0.45rem 0.85rem',
              borderRadius: '6px',
              fontSize: '0.8rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            Logout
          </button>
        </div>
      </header>

      <main style={{ maxWidth: '960px', margin: '0 auto', padding: '1.25rem' }}>
        {/* Navigation Sub-Tabs */}
        <div style={{ display: 'flex', gap: '0.75rem', borderBottom: '2px solid #cbd5e1', marginBottom: '1.25rem' }}>
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            style={{
              padding: '0.65rem 1.1rem',
              background: 'none',
              border: 'none',
              fontWeight: activeTab === 'orders' ? '700' : '500',
              color: activeTab === 'orders' ? '#2563eb' : '#64748b',
              borderBottom: activeTab === 'orders' ? '2px solid #2563eb' : 'none',
              marginBottom: '-2px',
              cursor: 'pointer',
              fontSize: '0.95rem'
            }}
          >
            📦 Deliveries ({activeDeliveries.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            style={{
              padding: '0.65rem 1.1rem',
              background: 'none',
              border: 'none',
              fontWeight: activeTab === 'settings' ? '700' : '500',
              color: activeTab === 'settings' ? '#2563eb' : '#64748b',
              borderBottom: activeTab === 'settings' ? '2px solid #2563eb' : 'none',
              marginBottom: '-2px',
              cursor: 'pointer',
              fontSize: '0.95rem'
            }}
          >
            ⚙️ Settings & Profile
          </button>
        </div>

        {activeTab === 'orders' ? (
          <div>
            {message.text && (
              <div className={message.type === 'success' ? 'alert-success' : 'alert-error'} style={{ marginBottom: '1rem' }}>
                {message.text}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: '700', margin: 0 }}>
                My Assigned Deliveries ({activeDeliveries.length})
              </h2>
              <button onClick={fetchOrders} className="btn-primary" style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem' }}>
                🔄 Refresh
              </button>
            </div>

            {loading ? (
              <div className="card">Loading your assigned deliveries...</div>
            ) : activeDeliveries.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
                No delivery orders assigned to you right now. Assigned orders will appear here automatically.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1rem', marginBottom: '2rem' }}>
                {activeDeliveries.map((ord) => (
                  <div key={ord._id} className="card" style={{ borderLeft: '4px solid #2563eb' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>#{ord.orderNumber}</strong>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          Placed at {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      <span className="status-badge" style={{ backgroundColor: '#dbeafe', color: '#1d4ed8', textTransform: 'uppercase' }}>
                        {ord.orderStatus.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', marginBottom: '0.85rem', fontSize: '0.9rem' }}>
                      <div>
                        <strong>Customer:</strong> {ord.customerName}
                        <div>
                          <a href={`tel:${ord.customerPhone}`} style={{ color: '#2563eb', fontWeight: '600' }}>
                            📞 {ord.customerPhone}
                          </a>
                        </div>
                      </div>
                      <div>
                        <strong>Delivery Address:</strong>
                        <div style={{ color: '#334155' }}>{ord.deliveryAddress || 'Address not provided'}</div>
                      </div>
                      <div>
                        <strong>Collect Cash (COD):</strong>
                        <div style={{ fontSize: '1.1rem', fontWeight: '700', color: '#15803d' }}>
                          {currency}{ord.total}
                        </div>
                      </div>
                    </div>

                    <div style={{ backgroundColor: '#f8fafc', padding: '0.65rem 0.85rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.85rem' }}>
                      <strong>Items:</strong>{' '}
                      {ord.items.map((it) => `${it.name} x${it.quantity}`).join(', ')}
                    </div>

                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                      {(ord.orderStatus === 'ready' || ord.orderStatus === 'confirmed' || ord.orderStatus === 'preparing') && (
                        <button
                          disabled={updatingId === ord._id}
                          onClick={() => handleStatusUpdate(ord._id, 'out_for_delivery')}
                          className="btn-primary"
                          style={{ backgroundColor: '#2563eb' }}
                        >
                          {updatingId === ord._id ? 'Updating...' : '🛵 Pick Up & Start Delivery'}
                        </button>
                      )}

                      {ord.orderStatus === 'out_for_delivery' && (
                        <button
                          disabled={updatingId === ord._id}
                          onClick={() => handleStatusUpdate(ord._id, 'delivered')}
                          className="btn-primary"
                          style={{ backgroundColor: '#059669' }}
                        >
                          {updatingId === ord._id ? 'Updating...' : '✅ Mark Delivered & Paid'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {completedDeliveries.length > 0 && (
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: '700', color: '#475569', marginBottom: '0.75rem' }}>
                  Recently Delivered ({completedDeliveries.length})
                </h3>
                <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Customer</th>
                        <th>Address</th>
                        <th>Collected</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {completedDeliveries.slice(0, 10).map((ord) => (
                        <tr key={ord._id}>
                          <td><strong>#{ord.orderNumber}</strong></td>
                          <td>{ord.customerName}</td>
                          <td style={{ fontSize: '0.8rem' }}>{ord.deliveryAddress}</td>
                          <td><strong>{currency}{ord.total}</strong></td>
                          <td><span className="status-badge badge-delivered">Delivered</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ================= SETTINGS / PROFILE TAB ================= */
          <div style={{ display: 'grid', gap: '1.5rem' }}>
            <div className="card">
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
                👤 Delivery Partner Profile
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', fontSize: '0.9rem' }}>
                <div><strong>Name:</strong> {user?.name}</div>
                <div><strong>Username:</strong> @{user?.username}</div>
                <div><strong>Phone:</strong> {user?.phone}</div>
                <div><strong>Restaurant:</strong> {restaurant?.name || 'N/A'}</div>
                <div><strong>Role:</strong> {user?.role}</div>
                <div>
                  <strong>Account Status:</strong>{' '}
                  <span style={{ color: '#15803d', fontWeight: '700' }}>🟢 Active</span>
                </div>
              </div>
            </div>

            <div className="card">
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
                🔒 Change Password
              </h3>

              {pwMessage.text && (
                <div className={pwMessage.type === 'success' ? 'alert-success' : 'alert-error'} style={{ marginBottom: '1rem' }}>
                  {pwMessage.text}
                </div>
              )}

              <form onSubmit={handlePasswordChange}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                  <div className="form-group">
                    <label>Current Password</label>
                    <input
                      type="password"
                      required
                      value={pwForm.currentPassword}
                      onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                      placeholder="Enter current password"
                    />
                  </div>
                  <div className="form-group">
                    <label>New Password (8+ chars, Upper/Lower/Num)</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={pwForm.newPassword}
                      onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                      placeholder="Enter new password"
                    />
                  </div>
                  <div className="form-group">
                    <label>Confirm New Password</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={pwForm.confirmNewPassword}
                      onChange={(e) => setPwForm({ ...pwForm, confirmNewPassword: e.target.value })}
                      placeholder="Confirm new password"
                    />
                  </div>
                </div>

                <button type="submit" disabled={pwSaving} className="btn-primary" style={{ backgroundColor: '#0f172a' }}>
                  {pwSaving ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default DeliveryDashboardPage;
