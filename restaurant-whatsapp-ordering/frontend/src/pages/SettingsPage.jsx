import { useState, useEffect } from 'react';
import { getSettings, updateSettings } from '../api/restaurantApi';
import { changePassword } from '../api/login';
import { useAuth } from '../context/AuthContext';

const SettingsPage = () => {
  const { user } = useAuth();
  const [settings, setSettings] = useState({
    restaurantName: '',
    logo: '',
    description: '',
    phone: '',
    email: '',
    address: '',
    openingHours: '',
    currency: '₹',
    deliveryFee: 0,
    minOrderAmount: 0,
    deliveryEnabled: true,
    pickupEnabled: true,
    active: true,
    botClosedReplyEnabled: true
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Change Password State
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await getSettings();
      if (res.data.data.settings) {
        setSettings(res.data.data.settings);
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to load restaurant settings.' });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSettings((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      const payload = {
        ...settings,
        deliveryFee: Number(settings.deliveryFee),
        minOrderAmount: Number(settings.minOrderAmount)
      };

      const res = await updateSettings(payload);
      setSettings(res.data.data.settings);
      window.dispatchEvent(
        new CustomEvent('restaurant_settings_sync', { detail: res.data.data.settings })
      );
      setMessage({ type: 'success', text: 'Restaurant settings updated successfully.' });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update settings.'
      });
    } finally {
      setSaving(false);
    }
  };

  const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwMessage({ type: '', text: '' });

    if (!STRONG_PASSWORD_REGEX.test(passwordData.newPassword)) {
      setPwMessage({
        type: 'error',
        text: 'New password must be at least 8 characters long and contain at least 1 uppercase letter, 1 lowercase letter, and 1 number.'
      });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmNewPassword) {
      setPwMessage({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    setPwSaving(true);
    try {
      await changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });
      setPwMessage({ type: 'success', text: 'Admin password changed successfully!' });
      setPasswordData({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
    } catch (err) {
      setPwMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update password.'
      });
    } finally {
      setPwSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <h3>Loading configuration...</h3>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: '700' }}>⚙️ Restaurant Settings</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Configure single-restaurant parameters, delivery options, and operating hours.
        </p>
      </div>

      {message.text && (
        <div className={message.type === 'success' ? 'alert-success' : 'alert-error'}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* General Details */}
        <div className="card">
          <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
            🏪 General Information
          </h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Restaurant Name</label>
              <input
                type="text"
                name="restaurantName"
                required
                value={settings.restaurantName}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label>WhatsApp / Contact Phone</label>
              <input
                type="text"
                name="phone"
                required
                value={settings.phone}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                value={settings.email}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label>Operating Hours</label>
              <input
                type="text"
                name="openingHours"
                value={settings.openingHours}
                onChange={handleChange}
                placeholder="e.g. 10:00 AM - 11:00 PM"
              />
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label>Physical Address</label>
            <textarea
              name="address"
              rows="2"
              value={settings.address}
              onChange={handleChange}
            />
          </div>

          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label>Restaurant Logo Image URL (Optional)</label>
            <input
              type="url"
              name="logo"
              value={settings.logo || ''}
              onChange={handleChange}
              placeholder="https://example.com/logo.png"
            />
          </div>

          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label>Tagline / Description</label>
            <input
              type="text"
              name="description"
              value={settings.description}
              onChange={handleChange}
            />
          </div>
        </div>

        {/* Pricing & Fulfillment Rules */}
        <div className="card">
          <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
            🚚 Delivery & Ordering Controls
          </h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Currency Symbol</label>
              <input
                type="text"
                name="currency"
                value={settings.currency}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label>Delivery Fee ({settings.currency})</label>
              <input
                type="number"
                name="deliveryFee"
                min="0"
                value={settings.deliveryFee}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label>Minimum Order Amount ({settings.currency})</label>
              <input
                type="number"
                name="minOrderAmount"
                min="0"
                value={settings.minOrderAmount}
                onChange={handleChange}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginTop: '1.25rem' }}>
            <div className="toggle-group">
              <input
                type="checkbox"
                id="active"
                name="active"
                checked={settings.active}
                onChange={handleChange}
              />
              <label htmlFor="active" style={{ fontSize: '0.9rem', fontWeight: '600' }}>
                🟢 Accept Orders (Store Open)
              </label>
            </div>

            <div className="toggle-group">
              <input
                type="checkbox"
                id="deliveryEnabled"
                name="deliveryEnabled"
                checked={settings.deliveryEnabled}
                onChange={handleChange}
              />
              <label htmlFor="deliveryEnabled" style={{ fontSize: '0.9rem', fontWeight: '600' }}>
                🛵 Delivery Enabled
              </label>
            </div>

            <div className="toggle-group">
              <input
                type="checkbox"
                id="pickupEnabled"
                name="pickupEnabled"
                checked={settings.pickupEnabled}
                onChange={handleChange}
              />
              <label htmlFor="pickupEnabled" style={{ fontSize: '0.9rem', fontWeight: '600' }}>
                🥡 Pickup Enabled
              </label>
            </div>

            <div className="toggle-group">
              <input
                type="checkbox"
                id="botClosedReplyEnabled"
                name="botClosedReplyEnabled"
                checked={settings.botClosedReplyEnabled !== false}
                onChange={handleChange}
              />
              <label htmlFor="botClosedReplyEnabled" style={{ fontSize: '0.9rem', fontWeight: '600' }}>
                💬 Auto-reply when Chatbot is OFF
              </label>
            </div>
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn-primary" style={{ marginTop: '1rem' }}>
          {saving ? 'Saving Changes...' : 'Save Settings'}
        </button>
      </form>

      {/* Admin Profile & Password Security */}
      <div className="card" style={{ marginTop: '2rem' }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
          👤 Profile & Security (Change Password)
        </h3>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.75rem',
          backgroundColor: '#f8fafc',
          padding: '0.85rem 1rem',
          borderRadius: '6px',
          marginBottom: '1.25rem',
          fontSize: '0.85rem'
        }}>
          <div><strong>Name:</strong> {user?.name || 'Admin'}</div>
          <div><strong>Username:</strong> @{user?.username || 'N/A'}</div>
          <div><strong>Email:</strong> {user?.email || 'N/A'}</div>
          <div><strong>Phone:</strong> {user?.phone || 'N/A'}</div>
          <div><strong>Role:</strong> {user?.role || 'RestaurantAdmin'}</div>
        </div>

        {pwMessage.text && (
          <div className={pwMessage.type === 'success' ? 'alert-success' : 'alert-error'} style={{ marginBottom: '1rem' }}>
            {pwMessage.text}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
            <div className="form-group">
              <label>Current Password</label>
              <input
                type="password"
                required
                value={passwordData.currentPassword}
                onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                placeholder="Enter current password"
              />
            </div>
            <div className="form-group">
              <label>New Password (min 8 chars, upper, lower, number)</label>
              <input
                type="password"
                required
                minLength={8}
                value={passwordData.newPassword}
                onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                placeholder="Enter strong new password"
              />
            </div>
            <div className="form-group">
              <label>Confirm New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={passwordData.confirmNewPassword}
                onChange={(e) => setPasswordData({ ...passwordData, confirmNewPassword: e.target.value })}
                placeholder="Confirm new password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={pwSaving}
            className="btn-primary"
            style={{ backgroundColor: '#0f172a' }}
          >
            {pwSaving ? 'Updating Password...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default SettingsPage;