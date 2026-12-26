import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import superAdminApi from '../api/superAdminApi';

const SuperAdminPage = () => {
  const { user, logout } = useAuth();

  const [stats, setStats] = useState({
    totalRestaurants: 0,
    activeRestaurants: 0,
    gracePeriodRestaurants: 0,
    expiredOrSuspendedCount: 0,
    totalRevenue: 0,
    totalBalanceDue: 0
  });

  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [message, setMessage] = useState({ type: '', text: '' });

  // Password Policy
  const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  const isStrongPassword = (pwd) => typeof pwd === 'string' && STRONG_PASSWORD_REGEX.test(pwd);

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [viewDetails, setViewDetails] = useState(null);
  const [loadingView, setLoadingView] = useState(false);

  // Add Restaurant Form
  const defaultDueDate = new Date();
  defaultDueDate.setMonth(defaultDueDate.getMonth() + 6);

  const [addForm, setAddForm] = useState({
    name: '',
    ownerName: '',
    phone: '',
    email: '',
    address: '',
    whatsappPhoneNumberId: '',
    whatsappAccessToken: '',
    upiId: '',
    adminUsername: '',
    adminPassword: '',
    planType: 'half_yearly',
    planAmount: 12000,
    paidAmount: 12000,
    nextDueDate: defaultDueDate.toISOString().split('T')[0]
  });
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Edit Restaurant Form
  const [editForm, setEditForm] = useState({
    name: '',
    ownerName: '',
    phone: '',
    email: '',
    address: '',
    whatsappPhoneNumberId: '',
    whatsappAccessToken: '',
    upiId: '',
    planType: 'half_yearly',
    planAmount: 0,
    nextDueDate: '',
    gracePeriodDays: 5,
    deliveryFee: 50,
    minOrderAmount: 100,
    adminEmail: '',
    adminPhone: '',
    newAdminPassword: ''
  });
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Delete Confirmation
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [submittingDelete, setSubmittingDelete] = useState(false);

  // Payment Form
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    note: '',
    newNextDueDate: ''
  });
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // Fetch Stats and Restaurants
  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsRes, listRes] = await Promise.all([
        superAdminApi.getStats(),
        superAdminApi.getRestaurants()
      ]);

      if (statsRes.data?.data?.stats) {
        setStats(statsRes.data.data.stats);
      }
      if (listRes.data?.data?.restaurants) {
        setRestaurants(listRes.data.data.restaurants);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to fetch Super Admin data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showFeedback = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 6000);
  };

  // Toggle Suspend (Kill Switch)
  const handleToggleSuspend = async (r) => {
    try {
      const res = await superAdminApi.toggleSuspend(r._id);
      const { isManuallySuspended, subscriptionStatus } = res.data.data;

      setRestaurants((prev) =>
        prev.map((item) =>
          item._id === r._id
            ? { ...item, isManuallySuspended, subscriptionStatus }
            : item
        )
      );

      showFeedback(
        'success',
        `Access for '${r.name}' has been ${isManuallySuspended ? 'SUSPENDED 🔴' : 'ACTIVATED 🟢'}`
      );
      const statsRes = await superAdminApi.getStats();
      if (statsRes.data?.data?.stats) setStats(statsRes.data.data.stats);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to toggle restaurant access.');
    }
  };

  // ================= VIEW DETAILS MODAL =================
  const handleOpenView = async (r) => {
    setSelectedRestaurant(r);
    setViewDetails(null);
    setLoadingView(true);
    setShowViewModal(true);

    try {
      const res = await superAdminApi.getRestaurantById(r._id);
      setViewDetails(res.data?.data?.restaurant || r);
    } catch (err) {
      setViewDetails(r); // fallback to table row data
    } finally {
      setLoadingView(false);
    }
  };

  // ================= EDIT RESTAURANT MODAL =================
  const handleOpenEdit = (r) => {
    setSelectedRestaurant(r);
    const dueDateStr = r.nextDueDate ? new Date(r.nextDueDate).toISOString().split('T')[0] : '';

    setEditForm({
      name: r.name || '',
      ownerName: r.ownerName || '',
      phone: r.phone || '',
      email: r.email || '',
      address: r.address || '',
      whatsappPhoneNumberId: r.whatsappPhoneNumberId || '',
      whatsappAccessToken: '',
      upiId: r.upiId || '',
      planType: r.planType || 'half_yearly',
      planAmount: r.planAmount || 0,
      nextDueDate: dueDateStr,
      gracePeriodDays: r.gracePeriodDays || 5,
      deliveryFee: r.deliveryFee !== undefined ? r.deliveryFee : 50,
      minOrderAmount: r.minOrderAmount !== undefined ? r.minOrderAmount : 100,
      adminEmail: r.admin?.email || '',
      adminPhone: r.admin?.phone || '',
      newAdminPassword: ''
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRestaurant) return;

    if (editForm.newAdminPassword && !isStrongPassword(editForm.newAdminPassword)) {
      showFeedback('error', 'New admin password must be at least 8 characters long and contain at least 1 uppercase letter, 1 lowercase letter, and 1 number.');
      return;
    }

    setSubmittingEdit(true);
    try {
      const res = await superAdminApi.updateRestaurant(selectedRestaurant._id, editForm);
      const updated = res.data?.data?.restaurant;

      setRestaurants((prev) =>
        prev.map((item) => (item._id === selectedRestaurant._id ? { ...item, ...updated } : item))
      );

      setShowEditModal(false);
      showFeedback('success', `Restaurant '${updated.name}' details and admin credentials updated successfully!`);
      fetchData();
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to update restaurant.');
    } finally {
      setSubmittingEdit(false);
    }
  };

  // ================= CASCADE DELETE MODAL =================
  const handleOpenDelete = (r) => {
    setSelectedRestaurant(r);
    setDeleteConfirmText('');
    setShowDeleteModal(true);
  };

  const handleDeleteSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRestaurant) return;

    if (deleteConfirmText.trim() !== selectedRestaurant.name.trim()) {
      showFeedback('error', `Confirmation mismatch. Please type exactly '${selectedRestaurant.name}' to delete.`);
      return;
    }

    setSubmittingDelete(true);
    try {
      const res = await superAdminApi.deleteRestaurant(selectedRestaurant._id);
      const summary = res.data?.data?.deletedSummary;

      setRestaurants((prev) => prev.filter((item) => item._id !== selectedRestaurant._id));
      setShowDeleteModal(false);

      const msg = summary
        ? `Deleted '${summary.restaurantName}': Purged ${summary.users} user(s), ${summary.menuItems} menu item(s), and ${summary.orders} order(s).`
        : `Restaurant '${selectedRestaurant.name}' and all associated records permanently deleted.`;

      showFeedback('success', msg);
      fetchData();
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to delete restaurant.');
    } finally {
      setSubmittingDelete(false);
    }
  };

  // ================= PAYMENT MODALS =================
  const handleOpenPayment = (r) => {
    setSelectedRestaurant(r);
    const futureDue = new Date(r.nextDueDate || Date.now());
    futureDue.setMonth(futureDue.getMonth() + (r.planType === 'yearly' ? 12 : r.planType === 'monthly' ? 1 : 6));

    setPaymentForm({
      amount: r.balanceDue > 0 ? r.balanceDue : r.planAmount || '',
      note: 'Subscription renewal payment',
      newNextDueDate: futureDue.toISOString().split('T')[0]
    });
    setShowPaymentModal(true);
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRestaurant) return;

    setSubmittingPayment(true);
    try {
      const res = await superAdminApi.addPayment(selectedRestaurant._id, paymentForm);
      const updated = res.data?.data?.restaurant;

      setRestaurants((prev) =>
        prev.map((item) => (item._id === selectedRestaurant._id ? { ...item, ...updated } : item))
      );

      setShowPaymentModal(false);
      showFeedback('success', `Payment of ₹${paymentForm.amount} recorded successfully for ${selectedRestaurant.name}!`);
      fetchData();
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleOpenHistory = (r) => {
    setSelectedRestaurant(r);
    setShowHistoryModal(true);
  };

  // ================= ADD RESTAURANT SUBMIT =================
  const handleAddSubmit = async (e) => {
    e.preventDefault();

    if (!isStrongPassword(addForm.adminPassword)) {
      showFeedback('error', 'Admin password must be at least 8 characters long and contain at least 1 uppercase letter, 1 lowercase letter, and 1 number.');
      return;
    }

    setSubmittingAdd(true);

    try {
      const res = await superAdminApi.createRestaurant(addForm);
      const created = res.data?.data?.restaurant;

      setShowAddModal(false);
      showFeedback('success', `Restaurant '${created.name}' and admin user '@${created.admin?.username}' created successfully!`);

      // Reset form
      setAddForm({
        name: '',
        ownerName: '',
        phone: '',
        email: '',
        address: '',
        whatsappPhoneNumberId: '',
        whatsappAccessToken: '',
        upiId: '',
        adminUsername: '',
        adminPassword: '',
        planType: 'half_yearly',
        planAmount: 12000,
        paidAmount: 12000,
        nextDueDate: defaultDueDate.toISOString().split('T')[0]
      });

      fetchData();
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to create new restaurant.');
    } finally {
      setSubmittingAdd(false);
    }
  };

  // Filtered Restaurants
  const filteredRestaurants = restaurants.filter((r) => {
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      r.name?.toLowerCase().includes(q) ||
      r.ownerName?.toLowerCase().includes(q) ||
      r.phone?.includes(q) ||
      r.whatsappPhoneNumberId?.includes(q) ||
      r.admin?.username?.toLowerCase().includes(q);

    const matchesStatus =
      statusFilter === 'ALL' || r.subscriptionStatus === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ACTIVE':
        return <span className="status-badge" style={{ backgroundColor: '#dcfce7', color: '#15803d' }}>🟢 ACTIVE</span>;
      case 'GRACE_PERIOD':
        return <span className="status-badge" style={{ backgroundColor: '#fef3c7', color: '#b45309' }}>🟡 GRACE PERIOD</span>;
      case 'EXPIRED':
        return <span className="status-badge" style={{ backgroundColor: '#fee2e2', color: '#b91c1c' }}>🔴 EXPIRED</span>;
      case 'SUSPENDED':
        return <span className="status-badge" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>⛔ SUSPENDED</span>;
      default:
        return <span className="status-badge">{status}</span>;
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc' }}>
      {/* Super Admin Top Header */}
      <header style={{
        backgroundColor: '#0f172a',
        color: '#fff',
        padding: '1rem 2rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            fontSize: '1.4rem',
            backgroundColor: '#2563eb',
            width: '40px',
            height: '40px',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            🏢
          </div>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0 }}>Super Admin Platform</h1>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Multi-Tenant Software Manager & High Security</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: '600' }}>{user?.name || 'Software Owner'}</div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>@{user?.username}</div>
          </div>
          <button
            onClick={() => logout('manual')}
            style={{
              backgroundColor: '#ef4444',
              color: '#fff',
              border: 'none',
              padding: '0.45rem 0.9rem',
              borderRadius: '6px',
              fontSize: '0.85rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main style={{ maxWidth: '1440px', margin: '0 auto', padding: '1.5rem' }}>
        {/* Global Alert Notification */}
        {message.text && (
          <div
            className={message.type === 'success' ? 'alert-success' : 'alert-error'}
            style={{ marginBottom: '1.5rem' }}
          >
            {message.text}
          </div>
        )}

        {/* ================= KPI STATS CARDS ================= */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1.25rem',
          marginBottom: '2rem'
        }}>
          <div className="kpi-card" style={{ borderLeft: '4px solid #2563eb' }}>
            <span className="kpi-title">Total Clients</span>
            <div className="kpi-value">{stats.totalRestaurants}</div>
            <span className="kpi-subtitle">Onboarded restaurants</span>
          </div>

          <div className="kpi-card" style={{ borderLeft: '4px solid #10b981' }}>
            <span className="kpi-title">Active Clients</span>
            <div className="kpi-value" style={{ color: '#15803d' }}>{stats.activeRestaurants}</div>
            <span className="kpi-subtitle">Live and paying</span>
          </div>

          <div className="kpi-card" style={{ borderLeft: '4px solid #f59e0b' }}>
            <span className="kpi-title">Grace Period</span>
            <div className="kpi-value" style={{ color: '#b45309' }}>{stats.gracePeriodRestaurants}</div>
            <span className="kpi-subtitle">Due within 5 days</span>
          </div>

          <div className="kpi-card" style={{ borderLeft: '4px solid #ef4444' }}>
            <span className="kpi-title">Suspended / Expired</span>
            <div className="kpi-value" style={{ color: '#b91c1c' }}>{stats.expiredOrSuspendedCount}</div>
            <span className="kpi-subtitle">Access paused</span>
          </div>

          <div className="kpi-card" style={{ borderLeft: '4px solid #059669' }}>
            <span className="kpi-title">Total Collected</span>
            <div className="kpi-value" style={{ color: '#047857' }}>₹{(stats.totalRevenue || 0).toLocaleString()}</div>
            <span className="kpi-subtitle">Total paid revenue</span>
          </div>

          <div className="kpi-card" style={{ borderLeft: '4px solid #dc2626' }}>
            <span className="kpi-title">Total Balance Due</span>
            <div className="kpi-value" style={{ color: '#b91c1c' }}>₹{(stats.totalBalanceDue || 0).toLocaleString()}</div>
            <span className="kpi-subtitle">Outstanding dues</span>
          </div>
        </div>

        {/* ================= CONTROLS & ACTION BAR ================= */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.25rem'
        }}>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', flex: 1, minWidth: '280px' }}>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by restaurant, owner, phone, or WhatsApp Phone ID..."
              style={{
                flex: 1,
                minWidth: '240px',
                padding: '0.65rem 0.85rem',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                fontSize: '0.9rem'
              }}
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                padding: '0.65rem 0.85rem',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                fontSize: '0.9rem',
                backgroundColor: '#fff'
              }}
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">🟢 Active</option>
              <option value="GRACE_PERIOD">🟡 Grace Period</option>
              <option value="EXPIRED">🔴 Expired</option>
              <option value="SUSPENDED">⛔ Suspended</option>
            </select>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary"
            style={{
              padding: '0.65rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              backgroundColor: '#2563eb'
            }}
          >
            <span>+</span> Add New Restaurant
          </button>
        </div>

        {/* ================= CLIENTS TABLE ================= */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              Loading software clients...
            </div>
          ) : filteredRestaurants.length === 0 ? (
            <div style={{ padding: '3.5rem', textAlign: 'center', color: '#64748b' }}>
              No restaurants found matching this search or filter.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Restaurant & Location</th>
                    <th>Owner & Login</th>
                    <th>WhatsApp Phone ID</th>
                    <th>Plan & Due Date</th>
                    <th>Paid / Due</th>
                    <th>Status</th>
                    <th>Kill Switch</th>
                    <th style={{ minWidth: '280px' }}>Management Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRestaurants.map((r) => (
                    <tr key={r._id}>
                      <td>
                        <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>{r.name}</strong>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{r.address || 'No physical address'}</div>
                      </td>

                      <td>
                        <div>{r.ownerName}</div>
                        <div style={{ fontSize: '0.75rem', color: '#2563eb' }}>
                          @{r.admin?.username || 'no_user'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{r.phone}</div>
                      </td>

                      <td>
                        <code style={{ fontSize: '0.8rem', backgroundColor: '#f1f5f9', padding: '0.2rem 0.4rem', borderRadius: '4px' }}>
                          {r.whatsappPhoneNumberId}
                        </code>
                      </td>

                      <td>
                        <div style={{ textTransform: 'capitalize', fontWeight: '600', fontSize: '0.85rem' }}>
                          {r.planType ? r.planType.replace('_', ' ') : 'N/A'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          Due: {r.nextDueDate ? new Date(r.nextDueDate).toLocaleDateString() : 'N/A'}
                        </div>
                      </td>

                      <td>
                        <div style={{ color: '#15803d', fontWeight: '600' }}>Paid: ₹{r.totalPaid?.toLocaleString()}</div>
                        {r.balanceDue > 0 ? (
                          <div style={{ color: '#dc2626', fontSize: '0.75rem', fontWeight: '600' }}>
                            Due: ₹{r.balanceDue?.toLocaleString()}
                          </div>
                        ) : (
                          <div style={{ color: '#64748b', fontSize: '0.75rem' }}>No balance</div>
                        )}
                      </td>

                      <td>
                        {getStatusBadge(r.subscriptionStatus)}
                      </td>

                      <td>
                        <button
                          onClick={() => handleToggleSuspend(r)}
                          style={{
                            padding: '0.35rem 0.65rem',
                            borderRadius: '4px',
                            border: '1px solid',
                            fontSize: '0.75rem',
                            fontWeight: '600',
                            cursor: 'pointer',
                            backgroundColor: r.isManuallySuspended ? '#fee2e2' : '#dcfce7',
                            borderColor: r.isManuallySuspended ? '#fca5a5' : '#86efac',
                            color: r.isManuallySuspended ? '#991b1b' : '#166534'
                          }}
                        >
                          {r.isManuallySuspended ? 'Suspended (OFF)' : 'Active (ON)'}
                        </button>
                      </td>

                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          {/* 👁️ View Details */}
                          <button
                            onClick={() => handleOpenView(r)}
                            title="View Full Restaurant Profile"
                            style={{
                              padding: '0.3rem 0.55rem',
                              fontSize: '0.75rem',
                              border: '1px solid #94a3b8',
                              backgroundColor: '#fff',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontWeight: '600'
                            }}
                          >
                            👁️ View
                          </button>

                          {/* ✏️ Edit Restaurant */}
                          <button
                            onClick={() => handleOpenEdit(r)}
                            title="Edit Restaurant & Reset Admin Password"
                            style={{
                              padding: '0.3rem 0.55rem',
                              fontSize: '0.75rem',
                              border: '1px solid #3b82f6',
                              backgroundColor: '#eff6ff',
                              color: '#1d4ed8',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontWeight: '600'
                            }}
                          >
                            ✏️ Edit
                          </button>

                          {/* 💳 Pay / Renew */}
                          <button
                            onClick={() => handleOpenPayment(r)}
                            title="Record Payment / Renew"
                            style={{
                              padding: '0.3rem 0.55rem',
                              fontSize: '0.75rem',
                              backgroundColor: '#059669',
                              color: '#fff',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontWeight: '600'
                            }}
                          >
                            + Pay
                          </button>

                          {/* 📜 Payment History */}
                          <button
                            onClick={() => handleOpenHistory(r)}
                            title="Payment History Audit"
                            style={{
                              padding: '0.3rem 0.55rem',
                              fontSize: '0.75rem',
                              border: '1px solid #cbd5e1',
                              backgroundColor: '#fff',
                              borderRadius: '4px',
                              cursor: 'pointer'
                            }}
                          >
                            📜 History ({r.paymentHistory?.length || 0})
                          </button>

                          {/* 🗑️ Cascade Delete */}
                          <button
                            onClick={() => handleOpenDelete(r)}
                            title="Permanently Delete Restaurant & All Data"
                            style={{
                              padding: '0.3rem 0.55rem',
                              fontSize: '0.75rem',
                              border: '1px solid #fca5a5',
                              backgroundColor: '#fff1f2',
                              color: '#b91c1c',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontWeight: '600'
                            }}
                          >
                            🗑️ Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* ================= MODAL 1: VIEW DETAILS ================= */}
      {showViewModal && selectedRestaurant && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '680px', maxHeight: '85vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0 }}>
                  🏢 {viewDetails?.name || selectedRestaurant.name}
                </h3>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Complete Client & Subscription Breakdown
                </span>
              </div>
              <button
                onClick={() => setShowViewModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', color: '#64748b', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {loadingView ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>Fetching detailed records...</div>
            ) : (
              <div>
                {/* Status & Access Header */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: '#f1f5f9',
                  padding: '0.75rem 1rem',
                  borderRadius: '6px',
                  marginBottom: '1.25rem'
                }}>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#475569', display: 'block' }}>Subscription Status:</span>
                    <strong>{getStatusBadge(viewDetails?.subscriptionStatus || selectedRestaurant.subscriptionStatus)}</strong>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#475569', display: 'block' }}>Kill Switch:</span>
                    <strong style={{ color: viewDetails?.isManuallySuspended ? '#dc2626' : '#166534' }}>
                      {viewDetails?.isManuallySuspended ? 'SUSPENDED (OFF)' : 'ACTIVE (ON)'}
                    </strong>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#475569', display: 'block' }}>Total Orders Processed:</span>
                    <strong style={{ fontSize: '1.1rem', color: '#2563eb' }}>
                      {viewDetails?.totalOrders !== undefined ? viewDetails.totalOrders : '...'}
                    </strong>
                  </div>
                </div>

                {/* Section: Restaurant Information */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <h4 style={{ fontSize: '0.9rem', color: '#0f172a', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.35rem', marginBottom: '0.75rem' }}>
                    🍽️ Restaurant Profile
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', fontSize: '0.85rem' }}>
                    <div><strong>Owner Name:</strong> {viewDetails?.ownerName}</div>
                    <div><strong>Phone:</strong> {viewDetails?.phone}</div>
                    <div><strong>Email:</strong> {viewDetails?.email || 'N/A'}</div>
                    <div><strong>Address:</strong> {viewDetails?.address || 'N/A'}</div>
                    <div><strong>Currency:</strong> {viewDetails?.currency || '₹'}</div>
                    <div><strong>Delivery Fee:</strong> ₹{viewDetails?.deliveryFee || 0}</div>
                    <div><strong>Min Order:</strong> ₹{viewDetails?.minOrderAmount || 0}</div>
                    <div><strong>Store Open:</strong> {viewDetails?.active ? '✅ Yes' : '❌ Closed'}</div>
                  </div>
                </div>

                {/* Section: WhatsApp Cloud API */}
                <div style={{ marginBottom: '1.25rem', backgroundColor: '#f0fdf4', padding: '0.85rem', borderRadius: '6px', border: '1px solid #bbf7d0' }}>
                  <h4 style={{ fontSize: '0.9rem', color: '#166534', margin: '0 0 0.5rem' }}>
                    💬 WhatsApp Cloud API Integration
                  </h4>
                  <div style={{ fontSize: '0.85rem' }}>
                    <div style={{ marginBottom: '0.35rem' }}>
                      <strong>Phone Number ID: </strong>
                      <code style={{ backgroundColor: '#fff', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #86efac' }}>
                        {viewDetails?.whatsappPhoneNumberId}
                      </code>
                    </div>
                    <div>
                      <strong>Custom Token: </strong>
                      <span>
                        {viewDetails?.hasAccessToken
                          ? `Configured (${viewDetails?.whatsappAccessTokenMasked || '****'})`
                          : 'Using Default System Token'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section: Linked Admin Credentials */}
                <div style={{ marginBottom: '1.25rem', backgroundColor: '#eff6ff', padding: '0.85rem', borderRadius: '6px', border: '1px solid #bfdbfe' }}>
                  <h4 style={{ fontSize: '0.9rem', color: '#1e40af', margin: '0 0 0.5rem' }}>
                    👤 Restaurant Admin Login Account
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', fontSize: '0.85rem' }}>
                    <div><strong>Username:</strong> @{viewDetails?.admin?.username || 'N/A'}</div>
                    <div><strong>Full Name:</strong> {viewDetails?.admin?.name || 'N/A'}</div>
                    <div><strong>Admin Email:</strong> {viewDetails?.admin?.email || 'N/A'}</div>
                    <div><strong>Admin Phone:</strong> {viewDetails?.admin?.phone || 'N/A'}</div>
                  </div>
                </div>

                {/* Section: Subscription & Ledger */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <h4 style={{ fontSize: '0.9rem', color: '#0f172a', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.35rem', marginBottom: '0.75rem' }}>
                    💳 Subscription & Financials
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', fontSize: '0.85rem', marginBottom: '1rem' }}>
                    <div className="card" style={{ padding: '0.65rem' }}>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Plan Type</span>
                      <strong style={{ display: 'block', textTransform: 'capitalize' }}>{viewDetails?.planType?.replace('_', ' ')}</strong>
                    </div>
                    <div className="card" style={{ padding: '0.65rem' }}>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Plan Amount</span>
                      <strong style={{ display: 'block' }}>₹{viewDetails?.planAmount?.toLocaleString()}</strong>
                    </div>
                    <div className="card" style={{ padding: '0.65rem' }}>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Total Paid</span>
                      <strong style={{ display: 'block', color: '#15803d' }}>₹{viewDetails?.totalPaid?.toLocaleString()}</strong>
                    </div>
                    <div className="card" style={{ padding: '0.65rem' }}>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Balance Due</span>
                      <strong style={{ display: 'block', color: viewDetails?.balanceDue > 0 ? '#dc2626' : '#64748b' }}>
                        ₹{viewDetails?.balanceDue?.toLocaleString()}
                      </strong>
                    </div>
                    <div className="card" style={{ padding: '0.65rem' }}>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Next Due Date</span>
                      <strong style={{ display: 'block' }}>
                        {viewDetails?.nextDueDate ? new Date(viewDetails.nextDueDate).toLocaleDateString() : 'N/A'}
                      </strong>
                    </div>
                  </div>

                  {/* Payment History Table */}
                  <h5 style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '0.5rem' }}>Payment History Log</h5>
                  <div style={{ maxHeight: '180px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                    {!viewDetails?.paymentHistory || viewDetails.paymentHistory.length === 0 ? (
                      <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.8rem', padding: '1rem' }}>No payment records found.</p>
                    ) : (
                      <table style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                            <th style={{ padding: '0.5rem' }}>Date</th>
                            <th style={{ padding: '0.5rem' }}>Amount</th>
                            <th style={{ padding: '0.5rem' }}>Note</th>
                          </tr>
                        </thead>
                        <tbody>
                          {viewDetails.paymentHistory.map((p, pIdx) => (
                            <tr key={pIdx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '0.5rem' }}>{new Date(p.date).toLocaleDateString()}</td>
                              <td style={{ padding: '0.5rem', fontWeight: '700', color: '#15803d' }}>+₹{p.amount?.toLocaleString()}</td>
                              <td style={{ padding: '0.5rem', color: '#475569' }}>{p.note || 'Subscription payment'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>

                <div style={{ textAlign: 'right', marginTop: '1.25rem', borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
                  <button
                    onClick={() => setShowViewModal(false)}
                    className="btn-primary"
                    style={{ backgroundColor: '#0f172a', padding: '0.55rem 1.25rem' }}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL 2: EDIT RESTAURANT & RESET ADMIN PASSWORD ================= */}
      {showEditModal && selectedRestaurant && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '640px', maxHeight: '88vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: '700', margin: 0 }}>✏️ Edit: {selectedRestaurant.name}</h3>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Modify Profile, WhatsApp Config, and Admin Credentials</span>
              </div>
              <button
                onClick={() => setShowEditModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', color: '#64748b', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div className="form-group">
                  <label>Restaurant Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Owner Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.ownerName}
                    onChange={(e) => setEditForm({ ...editForm, ownerName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Contact Phone *</label>
                  <input
                    type="text"
                    required
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Owner Email</label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                <label>Physical Address</label>
                <input
                  type="text"
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                />
              </div>

              {/* Meta WhatsApp Integration */}
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', marginBottom: '0.75rem', border: '1px solid #e2e8f0' }}>
                <h4 style={{ fontSize: '0.8rem', color: '#0f172a', margin: '0 0 0.5rem', textTransform: 'uppercase' }}>
                  WhatsApp Cloud API Credentials
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                  <div className="form-group">
                    <label>WhatsApp Phone Number ID *</label>
                    <input
                      type="text"
                      required
                      value={editForm.whatsappPhoneNumberId}
                      onChange={(e) => setEditForm({ ...editForm, whatsappPhoneNumberId: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Custom Access Token (Optional)</label>
                    <input
                      type="password"
                      value={editForm.whatsappAccessToken}
                      onChange={(e) => setEditForm({ ...editForm, whatsappAccessToken: e.target.value })}
                      placeholder={
                        selectedRestaurant?.hasAccessToken
                          ? `Configured (${selectedRestaurant.whatsappAccessTokenMasked || '****'}) — leave blank to keep`
                          : 'Leave blank to use system token'
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Restaurant Admin Account Security */}
              <div style={{ backgroundColor: '#eff6ff', padding: '0.75rem', borderRadius: '6px', marginBottom: '0.75rem', border: '1px solid #bfdbfe' }}>
                <h4 style={{ fontSize: '0.8rem', color: '#1e40af', margin: '0 0 0.5rem', textTransform: 'uppercase' }}>
                  Admin User Credentials & Password Reset
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                  <div className="form-group">
                    <label>Admin Email</label>
                    <input
                      type="email"
                      value={editForm.adminEmail}
                      onChange={(e) => setEditForm({ ...editForm, adminEmail: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Admin Phone</label>
                    <input
                      type="text"
                      value={editForm.adminPhone}
                      onChange={(e) => setEditForm({ ...editForm, adminPhone: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-group" style={{ marginTop: '0.5rem' }}>
                  <label>Reset Admin Password (leave blank to keep current)</label>
                  <input
                    type="password"
                    value={editForm.newAdminPassword}
                    onChange={(e) => setEditForm({ ...editForm, newAdminPassword: e.target.value })}
                    placeholder="Min 8 chars, uppercase, lowercase, number"
                  />
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Only fill this if you need to override and reset the restaurant admin's login password.
                  </span>
                </div>
              </div>

              {/* Subscription Plan & Billing */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div className="form-group">
                  <label>Plan Type</label>
                  <select
                    value={editForm.planType}
                    onChange={(e) => setEditForm({ ...editForm, planType: e.target.value })}
                    style={{ padding: '0.65rem', borderRadius: '6px', border: '1px solid var(--border)', backgroundColor: '#fff' }}
                  >
                    <option value="monthly">Monthly (30 Days)</option>
                    <option value="half_yearly">Half Yearly (6 Months)</option>
                    <option value="yearly">Yearly (12 Months)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Plan Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.planAmount}
                    onChange={(e) => setEditForm({ ...editForm, planAmount: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Next Due Date</label>
                  <input
                    type="date"
                    value={editForm.nextDueDate}
                    onChange={(e) => setEditForm({ ...editForm, nextDueDate: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Grace Days</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.gracePeriodDays}
                    onChange={(e) => setEditForm({ ...editForm, gracePeriodDays: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  style={{
                    padding: '0.65rem 1.25rem',
                    border: '1px solid var(--border)',
                    background: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEdit}
                  className="btn-primary"
                  style={{ padding: '0.65rem 1.5rem', backgroundColor: '#2563eb' }}
                >
                  {submittingEdit ? 'Saving Changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 3: CASCADE DELETE ================= */}
      {showDeleteModal && selectedRestaurant && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '520px', borderTop: '4px solid #dc2626' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: '700', color: '#dc2626', margin: 0 }}>
                ⚠️ Permanent Cascade Deletion
              </h3>
              <button
                onClick={() => setShowDeleteModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', color: '#64748b', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <div style={{
              backgroundColor: '#fef2f2',
              color: '#991b1b',
              padding: '1rem',
              borderRadius: '6px',
              border: '1px solid #fecaca',
              fontSize: '0.85rem',
              marginBottom: '1.25rem',
              lineHeight: 1.5
            }}>
              <strong>Warning: This action is permanent and irreversible.</strong>
              <p style={{ margin: '0.5rem 0' }}>
                Deleting <strong>{selectedRestaurant.name}</strong> will completely wipe:
              </p>
              <ul style={{ paddingLeft: '1.25rem', margin: '0.25rem 0' }}>
                <li>The Restaurant database profile & WhatsApp configurations</li>
                <li>The linked Restaurant Admin login account (@{selectedRestaurant.admin?.username || 'admin'})</li>
                <li>All Menu Categories and Food Items</li>
                <li>All Customer profiles, WhatsApp carts, and active sessions</li>
                <li>All Historical Orders and sales records</li>
              </ul>
            </div>

            <form onSubmit={handleDeleteSubmit}>
              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label style={{ fontSize: '0.85rem' }}>
                  Please type <strong>{selectedRestaurant.name}</strong> to confirm:
                </label>
                <input
                  type="text"
                  required
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={selectedRestaurant.name}
                  style={{ borderColor: deleteConfirmText === selectedRestaurant.name ? '#10b981' : '#dc2626' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  style={{
                    padding: '0.65rem 1.25rem',
                    border: '1px solid var(--border)',
                    background: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingDelete || deleteConfirmText.trim() !== selectedRestaurant.name.trim()}
                  style={{
                    padding: '0.65rem 1.5rem',
                    backgroundColor: deleteConfirmText.trim() === selectedRestaurant.name.trim() ? '#dc2626' : '#94a3b8',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    fontWeight: '600',
                    cursor: deleteConfirmText.trim() === selectedRestaurant.name.trim() ? 'pointer' : 'not-allowed'
                  }}
                >
                  {submittingDelete ? 'Deleting Everything...' : 'Confirm Permanent Delete'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 4: ADD NEW RESTAURANT ================= */}
      {showAddModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '640px', maxHeight: '88vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: '700' }}>🏢 Onboard New Restaurant Client</h3>
              <button
                onClick={() => setShowAddModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', color: '#64748b', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group">
                  <label>Restaurant Name *</label>
                  <input
                    type="text"
                    required
                    value={addForm.name}
                    onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                    placeholder="e.g. Spice Route Bistro"
                  />
                </div>

                <div className="form-group">
                  <label>Owner Full Name *</label>
                  <input
                    type="text"
                    required
                    value={addForm.ownerName}
                    onChange={(e) => setAddForm({ ...addForm, ownerName: e.target.value })}
                    placeholder="e.g. Ramesh Kumar"
                  />
                </div>

                <div className="form-group">
                  <label>Contact Phone (for WhatsApp & Login) *</label>
                  <input
                    type="text"
                    required
                    value={addForm.phone}
                    onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                    placeholder="+919876543210"
                  />
                </div>

                <div className="form-group">
                  <label>Owner Email</label>
                  <input
                    type="email"
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                    placeholder="owner@spiceroute.com"
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Physical Address</label>
                <input
                  type="text"
                  value={addForm.address}
                  onChange={(e) => setAddForm({ ...addForm, address: e.target.value })}
                  placeholder="Plot 12, Main Street, City"
                />
              </div>

              {/* Meta Credentials */}
              <div style={{ backgroundColor: '#f1f5f9', padding: '1rem', borderRadius: '6px', marginBottom: '1rem' }}>
                <h4 style={{ fontSize: '0.85rem', color: '#0f172a', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Meta WhatsApp API Settings
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
                  <div className="form-group">
                    <label>WhatsApp Phone Number ID *</label>
                    <input
                      type="text"
                      required
                      value={addForm.whatsappPhoneNumberId}
                      onChange={(e) => setAddForm({ ...addForm, whatsappPhoneNumberId: e.target.value })}
                      placeholder="e.g. 104859632145874"
                    />
                  </div>
                  <div className="form-group">
                    <label>Permanent Access Token (Optional)</label>
                    <input
                      type="password"
                      value={addForm.whatsappAccessToken}
                      onChange={(e) => setAddForm({ ...addForm, whatsappAccessToken: e.target.value })}
                      placeholder="Leave blank to use system token"
                    />
                  </div>
                </div>
              </div>

              {/* Login Credentials */}
              <div style={{ backgroundColor: '#eff6ff', padding: '1rem', borderRadius: '6px', marginBottom: '1rem' }}>
                <h4 style={{ fontSize: '0.85rem', color: '#1e3a8a', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Restaurant Admin Login Credentials
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
                  <div className="form-group">
                    <label>Login Username *</label>
                    <input
                      type="text"
                      required
                      value={addForm.adminUsername}
                      onChange={(e) => setAddForm({ ...addForm, adminUsername: e.target.value })}
                      placeholder="e.g. spiceroute_admin"
                    />
                  </div>
                  <div className="form-group">
                    <label>Login Password (min 8 chars, uppercase, lowercase, number) *</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={addForm.adminPassword}
                      onChange={(e) => setAddForm({ ...addForm, adminPassword: e.target.value })}
                      placeholder="••••••••"
                    />
                  </div>
                </div>
              </div>

              {/* Billing Plan */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div className="form-group">
                  <label>Plan Type</label>
                  <select
                    value={addForm.planType}
                    onChange={(e) => setAddForm({ ...addForm, planType: e.target.value })}
                    style={{ padding: '0.65rem', borderRadius: '6px', border: '1px solid var(--border)', backgroundColor: '#fff' }}
                  >
                    <option value="monthly">Monthly (30 Days)</option>
                    <option value="half_yearly">Half Yearly (6 Months)</option>
                    <option value="yearly">Yearly (12 Months)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Plan Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={addForm.planAmount}
                    onChange={(e) => setAddForm({ ...addForm, planAmount: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Initial Paid (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={addForm.paidAmount}
                    onChange={(e) => setAddForm({ ...addForm, paidAmount: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Next Due Date *</label>
                  <input
                    type="date"
                    required
                    value={addForm.nextDueDate}
                    onChange={(e) => setAddForm({ ...addForm, nextDueDate: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{
                    padding: '0.65rem 1.25rem',
                    border: '1px solid var(--border)',
                    background: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAdd}
                  className="btn-primary"
                  style={{ padding: '0.65rem 1.5rem' }}
                >
                  {submittingAdd ? 'Creating Client...' : 'Create & Provision Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 5: RECORD PAYMENT ================= */}
      {showPaymentModal && selectedRestaurant && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '700' }}>💵 Record Payment: {selectedRestaurant.name}</h3>
              <button
                onClick={() => setShowPaymentModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', color: '#64748b', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit}>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.85rem' }}>
                <div>Total Paid So Far: <strong>₹{selectedRestaurant.totalPaid?.toLocaleString()}</strong></div>
                <div>Current Balance Due: <strong style={{ color: selectedRestaurant.balanceDue > 0 ? '#dc2626' : '#166534' }}>₹{selectedRestaurant.balanceDue?.toLocaleString()}</strong></div>
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Payment Amount Received (₹) *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                  placeholder="e.g. 5000"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Payment Note / Reference</label>
                <input
                  type="text"
                  value={paymentForm.note}
                  onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })}
                  placeholder="e.g. Received via UPI / Cash"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                <label>Extend Next Due Date</label>
                <input
                  type="date"
                  value={paymentForm.newNextDueDate}
                  onChange={(e) => setPaymentForm({ ...paymentForm, newNextDueDate: e.target.value })}
                />
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Advances renewal date after this payment.
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  style={{
                    padding: '0.65rem 1.25rem',
                    border: '1px solid var(--border)',
                    background: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPayment}
                  className="btn-primary"
                  style={{ backgroundColor: '#059669', padding: '0.65rem 1.5rem' }}
                >
                  {submittingPayment ? 'Saving...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 6: PAYMENT HISTORY ================= */}
      {showHistoryModal && selectedRestaurant && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '540px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '700' }}>📜 Payment Audit: {selectedRestaurant.name}</h3>
              <button
                onClick={() => setShowHistoryModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', color: '#64748b', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
              {!selectedRestaurant.paymentHistory || selectedRestaurant.paymentHistory.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>No payment records yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {selectedRestaurant.paymentHistory.map((item, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '0.85rem 1rem',
                        backgroundColor: '#f8fafc',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: '600', color: '#0f172a' }}>{item.note || 'Subscription Payment'}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {new Date(item.date).toLocaleDateString()} at {new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      <div style={{ fontSize: '1.1rem', fontWeight: '700', color: '#15803d' }}>
                        +₹{item.amount?.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ textAlign: 'right', marginTop: '1.25rem', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="btn-primary"
                style={{ backgroundColor: '#0f172a' }}
              >
                Close History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminPage;
