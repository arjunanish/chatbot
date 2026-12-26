import { useState, useEffect } from 'react';
import { getCustomers, updateCustomer, getSettings } from '../api/restaurantApi';

const CustomersPage = () => {
  const [customers, setCustomers] = useState([]);
  const [currency, setCurrency] = useState('₹');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Customer Edit Modal State
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [formData, setFormData] = useState({ name: '', fullAddress: '' });
  const [saving, setSaving] = useState(false);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();

      const [custRes, settingsRes] = await Promise.all([
        getCustomers(params),
        getSettings()
      ]);

      setCustomers(custRes.data.data.customers || []);
      setTotalPages(custRes.data.data.pagination?.pages || 1);
      if (settingsRes.data.data.settings?.currency) {
        setCurrency(settingsRes.data.data.settings.currency);
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to load customer directory.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchCustomers();
  };

  const showFeedback = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 4000);
  };

  const handleOpenEdit = (cust) => {
    setSelectedCustomer(cust);
    setFormData({
      name: cust.name || '',
      fullAddress: cust.address?.fullAddress || ''
    });
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateCustomer(selectedCustomer._id, {
        name: formData.name,
        address: { fullAddress: formData.fullAddress }
      });

      const updated = res.data.data.customer;
      setCustomers((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
      showFeedback('success', 'Customer profile updated successfully.');
      setSelectedCustomer(null);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to update customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: '700' }}>👥 Customer Directory</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Registered WhatsApp customer profiles, order metrics, and saved addresses
          </p>
        </div>

        <button onClick={fetchCustomers} className="btn-primary" style={{ fontSize: '0.85rem' }}>
          🔄 Refresh
        </button>
      </div>

      {message.text && (
        <div className={message.type === 'success' ? 'alert-success' : 'alert-error'}>
          {message.text}
        </div>
      )}

      {/* Search Bar */}
      <div className="card" style={{ padding: '1rem', marginBottom: '1.25rem' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.75rem' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, phone number, or WhatsApp ID..."
            style={{
              flex: 1,
              padding: '0.65rem 0.85rem',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              fontSize: '0.9rem'
            }}
          />
          <button type="submit" className="btn-primary" style={{ padding: '0.65rem 1.25rem' }}>
            Search
          </button>
        </form>
      </div>

      {/* Customers Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>Loading customer records...</div>
        ) : customers.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            No customers found. Customers appear here once they message the bot or place an order.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>WhatsApp Number</th>
                  <th>Delivery Address</th>
                  <th>Total Orders</th>
                  <th>Total Spent</th>
                  <th>Last Order</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((cust) => (
                  <tr key={cust._id}>
                    <td>
                      <strong>{cust.name}</strong>
                    </td>
                    <td>
                      <a
                        href={`https://wa.me/${cust.whatsappId.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: '#16a34a', fontWeight: '600', fontSize: '0.85rem' }}
                      >
                        💬 {cust.phone}
                      </a>
                    </td>
                    <td style={{ fontSize: '0.85rem', color: cust.address?.fullAddress ? 'var(--text-main)' : 'var(--text-muted)', maxWidth: '240px' }}>
                      {cust.address?.fullAddress || 'No saved address'}
                    </td>
                    <td>
                      <span style={{ fontWeight: '600', fontSize: '0.85rem' }}>
                        {cust.totalOrders || 0} order(s)
                      </span>
                    </td>
                    <td>
                      <strong>{currency}{(cust.totalSpent || 0).toLocaleString()}</strong>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {cust.lastOrderAt ? new Date(cust.lastOrderAt).toLocaleDateString() : '—'}
                    </td>
                    <td>
                      <button
                        onClick={() => handleOpenEdit(cust)}
                        style={{
                          padding: '0.35rem 0.65rem',
                          borderRadius: '4px',
                          border: '1px solid #cbd5e1',
                          background: '#fff',
                          fontSize: '0.75rem',
                          fontWeight: '600'
                        }}
                      >
                        Edit Profile
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
            style={{ padding: '0.4rem 0.8rem', border: '1px solid #cbd5e1', borderRadius: '4px', background: '#fff' }}
          >
            &larr; Previous
          </button>
          <span style={{ display: 'flex', alignItems: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Page {page} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            style={{ padding: '0.4rem 0.8rem', border: '1px solid #cbd5e1', borderRadius: '4px', background: '#fff' }}
          >
            Next &rarr;
          </button>
        </div>
      )}

      {/* Edit Customer Profile Modal */}
      {selectedCustomer && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Edit Customer Profile</h3>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              WhatsApp ID: {selectedCustomer.whatsappId}
            </span>

            <form onSubmit={handleSaveCustomer} style={{ marginTop: '1.25rem' }}>
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Customer Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Rahul Sharma"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                <label>Saved Delivery Address</label>
                <textarea
                  rows="3"
                  value={formData.fullAddress}
                  onChange={(e) => setFormData({ ...formData, fullAddress: e.target.value })}
                  placeholder="Street name, Flat/House #, Landmark"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  style={{ padding: '0.6rem 1rem', border: '1px solid #cbd5e1', background: '#fff', borderRadius: '6px' }}
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomersPage;