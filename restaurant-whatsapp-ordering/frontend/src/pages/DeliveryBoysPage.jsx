import { useState, useEffect } from 'react';
import {
  getDeliveryBoys,
  createDeliveryBoy,
  toggleDeliveryBoyActive,
  deleteDeliveryBoy
} from '../api/deliveryApi';

const DeliveryBoysPage = () => {
  const [boys, setBoys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    username: '',
    password: ''
  });

  const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

  const fetchDeliveryBoys = async () => {
    try {
      const res = await getDeliveryBoys();
      setBoys(res.data?.data?.deliveryBoys || []);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to load delivery boys.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeliveryBoys();
  }, []);

  const showFeedback = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 5000);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!STRONG_PASSWORD_REGEX.test(form.password)) {
      showFeedback(
        'error',
        'Password must be at least 8 characters long and contain 1 uppercase letter, 1 lowercase letter, and 1 number.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await createDeliveryBoy(form);
      setForm({ name: '', phone: '', username: '', password: '' });
      showFeedback('success', 'Delivery boy created successfully.');
      fetchDeliveryBoys();
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to create delivery boy.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (boy) => {
    setTogglingId(boy._id);
    try {
      const res = await toggleDeliveryBoyActive(boy._id);
      const updated = res.data?.data?.deliveryBoy;
      setBoys((prev) => prev.map((b) => (b._id === boy._id ? updated : b)));
      showFeedback(
        'success',
        `${boy.name} has been ${updated.isActive ? 'ACTIVATED 🟢' : 'BLOCKED 🔴'}.`
      );
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to update status.');
    } finally {
      setTogglingId('');
    }
  };

  const handleDelete = async (boy) => {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete delivery boy "${boy.name}" (@${boy.username})?`
    );
    if (!confirmed) return;

    setDeletingId(boy._id);
    try {
      await deleteDeliveryBoy(boy._id);
      setBoys((prev) => prev.filter((b) => b._id !== boy._id));
      showFeedback('success', `Delivery boy "${boy.name}" permanently deleted.`);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to delete delivery boy.');
    } finally {
      setDeletingId('');
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: '700' }}>🛵 Delivery Boys</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Onboard, activate/block, and manage delivery accounts for your restaurant
        </p>
      </div>

      {message.text && (
        <div
          className={message.type === 'success' ? 'alert-success' : 'alert-error'}
          style={{ marginBottom: '1.25rem' }}
        >
          {message.text}
        </div>
      )}

      {/* Add Delivery Boy Form Card */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: '700', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
          ➕ Add Delivery Boy
        </h3>
        <form onSubmit={handleCreate}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', marginBottom: '1rem' }}>
            <div className="form-group">
              <label>Full Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Rahul Verma"
              />
            </div>

            <div className="form-group">
              <label>Phone Number *</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+919876543210"
              />
            </div>

            <div className="form-group">
              <label>Login Username *</label>
              <input
                type="text"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="e.g. rahul_delivery"
              />
            </div>

            <div className="form-group">
              <label>Password (8+ chars, Upper/Lower/Num) *</label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Adding Delivery Boy...' : 'Add Delivery Boy'}
          </button>
        </form>
      </div>

      {/* Delivery Boys List Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: '700', margin: 0 }}>
            Registered Delivery Boys ({boys.length})
          </h3>
        </div>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading delivery boys...
          </div>
        ) : boys.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            No delivery boys added yet. Use the form above to add your first delivery partner.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Username</th>
                  <th>Status</th>
                  <th>Active / Block</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {boys.map((b) => (
                  <tr key={b._id}>
                    <td><strong>{b.name}</strong></td>
                    <td>{b.phone}</td>
                    <td><code>@{b.username}</code></td>
                    <td>
                      <span
                        className="status-badge"
                        style={{
                          backgroundColor: b.isActive ? '#dcfce7' : '#fee2e2',
                          color: b.isActive ? '#166534' : '#991b1b',
                          fontWeight: '700'
                        }}
                      >
                        {b.isActive ? '🟢 Active' : '🔴 Blocked'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={togglingId === b._id}
                        onClick={() => handleToggleStatus(b)}
                        style={{
                          padding: '0.35rem 0.75rem',
                          borderRadius: '999px',
                          border: '1px solid',
                          fontSize: '0.78rem',
                          fontWeight: '700',
                          cursor: 'pointer',
                          backgroundColor: b.isActive ? '#fff1f2' : '#dcfce7',
                          borderColor: b.isActive ? '#fca5a5' : '#86efac',
                          color: b.isActive ? '#b91c1c' : '#166534'
                        }}
                      >
                        {togglingId === b._id
                          ? 'Updating...'
                          : b.isActive
                            ? 'Block Access'
                            : 'Activate'}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={deletingId === b._id}
                        onClick={() => handleDelete(b)}
                        style={{
                          padding: '0.35rem 0.7rem',
                          borderRadius: '4px',
                          border: '1px solid #fca5a5',
                          backgroundColor: '#fff',
                          color: '#dc2626',
                          fontSize: '0.78rem',
                          fontWeight: '600',
                          cursor: 'pointer'
                        }}
                      >
                        {deletingId === b._id ? 'Deleting...' : '🗑️ Delete'}
                      </button>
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

export default DeliveryBoysPage;
