import { useState, useEffect, useMemo } from 'react';
import { getOrderHistory, getSettings, updateOrderStatus } from '../api/restaurantApi';
import { getDeliveryBoys, assignOrderDeliveryBoy } from '../api/deliveryApi';

const getISTDateString = (daysOffset = 0) => {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000 + daysOffset * 24 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
};

const OrdersPage = () => {
  const todayStr = useMemo(() => getISTDateString(0), []);
  const yesterdayStr = useMemo(() => getISTDateString(-1), []);

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [orders, setOrders] = useState([]);
  const [summary, setSummary] = useState({
    totalOrders: 0,
    totalRevenue: 0,
    deliveryOrdersCount: 0,
    pickupOrdersCount: 0
  });
  const [currency, setCurrency] = useState('₹');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Selected Order for Detail View & Delivery Assignment
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [deliveryBoys, setDeliveryBoys] = useState([]);
  const [selectedRiderId, setSelectedRiderId] = useState('');
  const [assigningRider, setAssigningRider] = useState(false);

  const formatPrice = (val) => {
    const num = Number(val) || 0;
    return `${currency}${num.toLocaleString()}`;
  };

  const computeSummary = (list) => {
    let totalRevenue = 0;
    let deliveryOrdersCount = 0;
    let pickupOrdersCount = 0;
    list.forEach((o) => {
      if (o.orderType === 'delivery') deliveryOrdersCount += 1;
      else if (o.orderType === 'pickup') pickupOrdersCount += 1;
      if (o.orderStatus !== 'cancelled') totalRevenue += Number(o.total) || 0;
    });
    return {
      totalOrders: list.length,
      totalRevenue,
      deliveryOrdersCount,
      pickupOrdersCount
    };
  };

  const fetchOrdersHistory = async (targetDate = selectedDate) => {
    setLoading(true);
    try {
      const [historyRes, settingsRes, boysRes] = await Promise.all([
        getOrderHistory(targetDate),
        getSettings(),
        getDeliveryBoys().catch(() => ({ data: { data: { deliveryBoys: [] } } }))
      ]);

      const fetchedOrders = historyRes.data?.data?.orders || [];
      const fetchedSummary = historyRes.data?.data?.summary || computeSummary(fetchedOrders);
      setOrders(fetchedOrders);
      setSummary(fetchedSummary);

      const allBoys = boysRes.data?.data?.deliveryBoys || [];
      setDeliveryBoys(allBoys.filter((b) => b.isActive));

      const backendCurrency = settingsRes.data?.data?.settings?.currency;
      if (backendCurrency && backendCurrency.trim() !== '40') {
        setCurrency(backendCurrency.trim());
      } else {
        setCurrency('₹');
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to retrieve order history.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrdersHistory(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    const handleSync = (e) => {
      const incomingOrder = e?.detail;
      if (incomingOrder && incomingOrder._id) {
        const orderDateIst = new Date(
          new Date(incomingOrder.createdAt || Date.now()).getTime() + 5.5 * 60 * 60 * 1000
        )
          .toISOString()
          .slice(0, 10);

        if (orderDateIst === selectedDate) {
          setOrders((prev) => {
            const exists = prev.some((o) => o._id === incomingOrder._id);
            const nextList = exists
              ? prev.map((o) => (o._id === incomingOrder._id ? incomingOrder : o))
              : [incomingOrder, ...prev];
            setSummary(computeSummary(nextList));
            return nextList;
          });
        }

        setSelectedOrder((curr) =>
          curr && curr._id === incomingOrder._id ? incomingOrder : curr
        );
      } else {
        fetchOrdersHistory(selectedDate);
      }
    };

    window.addEventListener('order_sync', handleSync);
    window.addEventListener('order_status_sync', handleSync);

    return () => {
      window.removeEventListener('order_sync', handleSync);
      window.removeEventListener('order_status_sync', handleSync);
    };
  }, [selectedDate]);

  // Filter loaded calendar-day orders by status pill and search term
  const visibleOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      const matchesStatus = selectedStatus === 'all' || ord.orderStatus === selectedStatus;
      const matchesSearch =
        !q ||
        ord.orderNumber?.toLowerCase().includes(q) ||
        ord.customerName?.toLowerCase().includes(q) ||
        ord.customerPhone?.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [orders, selectedStatus, searchQuery]);

  const showFeedback = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 4500);
  };

  const openOrderModal = (ord) => {
    setSelectedOrder(ord);
    const currentBoyId = ord?.deliveryBoyId?._id || ord?.deliveryBoyId || '';
    setSelectedRiderId(currentBoyId);
  };

  const handleAssignDeliveryBoy = async () => {
    if (!selectedOrder || !selectedRiderId) {
      showFeedback('error', 'Please select an active delivery boy first.');
      return;
    }

    setAssigningRider(true);
    try {
      const res = await assignOrderDeliveryBoy(selectedOrder._id, selectedRiderId);
      const updated = res.data?.data?.order;
      setOrders((prev) => {
        const nextList = prev.map((ord) => (ord._id === selectedOrder._id ? updated : ord));
        setSummary(computeSummary(nextList));
        return nextList;
      });
      setSelectedOrder(updated);
      showFeedback('success', res.data?.message || 'Delivery boy assigned & customer notified on WhatsApp!');
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to assign delivery boy.');
    } finally {
      setAssigningRider(false);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    setStatusUpdating(true);
    try {
      const res = await updateOrderStatus(orderId, {
        status: newStatus,
        note: `Updated to ${newStatus} via Admin Dashboard`
      });

      const updated = res.data?.data?.order;

      setOrders((prev) => {
        const nextList = prev.map((ord) => (ord._id === orderId ? updated : ord));
        setSummary(computeSummary(nextList));
        return nextList;
      });

      if (selectedOrder && selectedOrder._id === orderId) {
        setSelectedOrder(updated);
      }

      showFeedback('success', `Order status changed to ${newStatus.replace(/_/g, ' ').toUpperCase()}`);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to update order status.');
    } finally {
      setStatusUpdating(false);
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

  const getNextStatusAction = (currentStatus) => {
    switch (currentStatus) {
      case 'pending':
        return { label: 'Confirm', next: 'confirmed', color: '#0284c7' };
      case 'confirmed':
        return { label: 'Prepare', next: 'preparing', color: '#7c3aed' };
      case 'preparing':
        return { label: 'Mark Ready', next: 'ready', color: '#ca8a04' };
      case 'ready':
        return { label: 'Dispatch', next: 'out_for_delivery', color: '#2563eb' };
      case 'out_for_delivery':
        return { label: 'Delivered', next: 'delivered', color: '#16a34a' };
      default:
        return null;
    }
  };

  const getPaymentModeLabel = (ord) =>
    ord.paymentMode || (ord.orderType === 'pickup' ? 'Pay at Pickup' : 'Pay on Delivery');

  return (
    <div>
      {/* Page Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
            🛍️ Live Orders & Calendar History
          </h2>
          <p className="text-sm text-slate-500">
            View complete day-by-day orders, revenue totals, and live dispatches
          </p>
        </div>

        <button
          onClick={() => fetchOrdersHistory(selectedDate)}
          className="btn-primary text-xs"
        >
          🔄 Refresh Date
        </button>
      </div>

      {message.text && (
        <div className={message.type === 'success' ? 'alert-success' : 'alert-error'}>
          {message.text}
        </div>
      )}

      {/* ================= SLEEK DATE FILTER BAR ================= */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold uppercase tracking-wider text-slate-400">
            📅 Select Date:
          </span>

          <button
            type="button"
            onClick={() => setSelectedDate(todayStr)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              selectedDate === todayStr
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Today
          </button>

          <button
            type="button"
            onClick={() => setSelectedDate(yesterdayStr)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              selectedDate === yesterdayStr
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Yesterday
          </button>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Search Box */}
        <div className="flex min-w-[240px] flex-1 sm:max-w-xs">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter Order #, Customer, Phone..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* ================= 4 DAILY SUMMARY KPI CARDS ================= */}
      <div className="mb-5 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-blue-600 bg-white p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Orders
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {summary.totalOrders}
          </div>
          <div className="text-xs text-slate-500">On {selectedDate}</div>
        </div>

        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-emerald-600 bg-white p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Revenue ({currency})
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">
            {formatPrice(summary.totalRevenue)}
          </div>
          <div className="text-xs text-slate-500">Excludes cancelled</div>
        </div>

        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-indigo-600 bg-white p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Delivery Orders
          </div>
          <div className="mt-1 text-2xl font-extrabold text-indigo-700">
            {summary.deliveryOrdersCount}
          </div>
          <div className="text-xs text-slate-500">🛵 Home delivery</div>
        </div>

        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 bg-white p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Pickup Orders
          </div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">
            {summary.pickupOrdersCount}
          </div>
          <div className="text-xs text-slate-500">🥡 Self pickup</div>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1">
        {['all', 'pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'].map((st) => (
          <button
            key={st}
            onClick={() => setSelectedStatus(st)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition ${
              selectedStatus === st
                ? 'bg-blue-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {st.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {/* ================= ORDERS LIST (RESPONSIVE TABLE + MOBILE CARDS) ================= */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading orders for {selectedDate}...
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No orders found for <strong>{selectedDate}</strong>
            {selectedStatus !== 'all' ? ` with status "${selectedStatus.replace(/_/g, ' ')}"` : ''}.
          </div>
        ) : (
          <>
            {/* Mobile Responsive Card View (< md) */}
            <div className="divide-y divide-slate-100 md:hidden">
              {visibleOrders.map((ord) => {
                const nextAction = getNextStatusAction(ord.orderStatus);
                const paymentLabel = getPaymentModeLabel(ord);
                return (
                  <div key={ord._id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => openOrderModal(ord)}
                          className="text-sm font-extrabold text-blue-600"
                        >
                          #{ord.orderNumber}
                        </button>
                        <div className="text-sm font-bold text-slate-900">{ord.customerName}</div>
                        <a
                          href={`https://wa.me/${ord.whatsappId ? ord.whatsappId.replace(/\D/g, '') : ''}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-emerald-600"
                        >
                          💬 {ord.customerPhone}
                        </a>
                      </div>
                      <div className="text-right">
                        <span className={`status-badge ${getStatusBadgeClass(ord.orderStatus)}`}>
                          {ord.orderStatus.replace(/_/g, ' ')}
                        </span>
                        <div className="mt-1 text-base font-extrabold text-slate-900">
                          {formatPrice(ord.total)}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                      {ord.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className={`rounded-md px-2 py-0.5 ${ord.orderType === 'delivery' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {ord.orderType === 'delivery' ? '🛵 Delivery' : '🥡 Pickup'}
                      </span>
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-800">
                        💵 {paymentLabel}
                      </span>
                      <span className="ml-auto text-slate-400">
                        {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className="flex gap-2 pt-1">
                      {nextAction && (
                        <button
                          disabled={statusUpdating}
                          onClick={() => handleUpdateStatus(ord._id, nextAction.next)}
                          style={{ backgroundColor: nextAction.color }}
                          className="flex-1 rounded-lg px-3 py-1.5 text-xs font-bold text-white"
                        >
                          {nextAction.label}
                        </button>
                      )}
                      <button
                        onClick={() => openOrderModal(ord)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (>= md) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Customer</th>
                    <th>Items Summary</th>
                    <th>Order Type</th>
                    <th>Payment Mode</th>
                    <th>Status</th>
                    <th>Total</th>
                    <th>Time</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOrders.map((ord) => {
                    const nextAction = getNextStatusAction(ord.orderStatus);
                    const paymentLabel = getPaymentModeLabel(ord);
                    const itemsText = ord.items.map((i) => `${i.name} ×${i.quantity}`).join(', ');
                    return (
                      <tr key={ord._id}>
                        <td>
                          <strong
                            style={{ color: 'var(--primary)', cursor: 'pointer' }}
                            onClick={() => openOrderModal(ord)}
                          >
                            #{ord.orderNumber}
                          </strong>
                        </td>
                        <td>
                          <div className="font-semibold text-slate-900">{ord.customerName}</div>
                          <a
                            href={`https://wa.me/${ord.whatsappId ? ord.whatsappId.replace(/\D/g, '') : ''}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-emerald-600"
                          >
                            💬 {ord.customerPhone}
                          </a>
                        </td>
                        <td>
                          <span className="text-xs text-slate-700" title={itemsText}>
                            {ord.items.length} item(s): {itemsText.substring(0, 36)}
                            {itemsText.length > 36 ? '...' : ''}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${
                              ord.orderType === 'delivery'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {ord.orderType === 'delivery' ? '🛵 Delivery' : '🥡 Pickup'}
                          </span>
                          {ord.orderType === 'delivery' && (ord.deliveryBoyId?.name || ord.assignedDeliveryBoyName) && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              Rider: {ord.deliveryBoyId?.name || ord.assignedDeliveryBoyName}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="inline-block rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                            💵 {paymentLabel}
                          </span>
                        </td>
                        <td>
                          <span className={`status-badge ${getStatusBadgeClass(ord.orderStatus)}`}>
                            {ord.orderStatus.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td>
                          <strong>{formatPrice(ord.total)}</strong>
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                            {nextAction && (
                              <button
                                disabled={statusUpdating}
                                onClick={() => handleUpdateStatus(ord._id, nextAction.next)}
                                style={{
                                  backgroundColor: nextAction.color,
                                  color: '#fff',
                                  border: 'none',
                                  padding: '0.35rem 0.65rem',
                                  borderRadius: '4px',
                                  fontSize: '0.75rem',
                                  fontWeight: '600'
                                }}
                              >
                                {nextAction.label}
                              </button>
                            )}
                            <button
                              onClick={() => openOrderModal(ord)}
                              style={{
                                padding: '0.35rem 0.65rem',
                                borderRadius: '4px',
                                border: '1px solid #cbd5e1',
                                background: '#fff',
                                fontSize: '0.75rem'
                              }}
                            >
                              Details
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* ================= ORDER DETAILS DRAWER / MODAL ================= */}
      {selectedOrder && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '620px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border)', paddingBottom: '1rem' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem' }}>Order #{selectedOrder.orderNumber}</h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Placed on {new Date(selectedOrder.createdAt).toLocaleString()}
                </span>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            </div>

            <div style={{ marginTop: '1.25rem' }}>
              {/* Order Status Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-main)', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1.25rem' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>CURRENT STATUS</span>
                  <span className={`status-badge ${getStatusBadgeClass(selectedOrder.orderStatus)}`} style={{ marginTop: '0.2rem' }}>
                    {selectedOrder.orderStatus.replace(/_/g, ' ')}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {selectedOrder.orderStatus !== 'cancelled' && selectedOrder.orderStatus !== 'delivered' && (
                    <button
                      disabled={statusUpdating}
                      onClick={() => handleUpdateStatus(selectedOrder._id, 'cancelled')}
                      style={{
                        backgroundColor: '#fff',
                        border: '1px solid #fca5a5',
                        color: '#dc2626',
                        padding: '0.4rem 0.75rem',
                        borderRadius: '4px',
                        fontSize: '0.8rem',
                        fontWeight: '600'
                      }}
                    >
                      Cancel Order
                    </button>
                  )}

                  {getNextStatusAction(selectedOrder.orderStatus) && (
                    <button
                      disabled={statusUpdating}
                      onClick={() => handleUpdateStatus(selectedOrder._id, getNextStatusAction(selectedOrder.orderStatus).next)}
                      className="btn-primary"
                      style={{
                        backgroundColor: getNextStatusAction(selectedOrder.orderStatus).color,
                        padding: '0.4rem 0.85rem',
                        fontSize: '0.8rem'
                      }}
                    >
                      {getNextStatusAction(selectedOrder.orderStatus).label}
                    </button>
                  )}
                </div>
              </div>

              {/* Customer & Delivery Details */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                <div style={{ padding: '0.75rem', border: '1px solid var(--border)', borderRadius: '6px' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-muted)' }}>CUSTOMER INFO</span>
                  <p style={{ fontWeight: '600', marginTop: '0.25rem' }}>{selectedOrder.customerName}</p>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{selectedOrder.customerPhone}</p>
                  <a
                    href={`https://wa.me/${selectedOrder.whatsappId ? selectedOrder.whatsappId.replace(/\D/g, '') : ''}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: '0.8rem', color: '#16a34a', fontWeight: '600', display: 'inline-block', marginTop: '0.4rem' }}
                  >
                    💬 Chat on WhatsApp
                  </a>
                </div>

                <div style={{ padding: '0.75rem', border: '1px solid var(--border)', borderRadius: '6px' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-muted)' }}>FULFILLMENT & PAYMENT</span>
                  <p style={{ fontWeight: '600', marginTop: '0.25rem', textTransform: 'capitalize' }}>
                    {selectedOrder.orderType === 'delivery' ? '🛵 Home Delivery' : '🥡 Takeaway / Pickup'}
                  </p>
                  <p style={{ fontSize: '0.8rem', color: '#b45309', fontWeight: '600', marginTop: '0.15rem' }}>
                    💵 {getPaymentModeLabel(selectedOrder)}
                  </p>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    {selectedOrder.deliveryAddress || 'Pickup at store'}
                  </p>
                </div>
              </div>

              {/* Selective Delivery Boy Assignment (Ready / Out for Delivery orders) */}
              {selectedOrder.orderType === 'delivery' &&
                ['ready', 'out_for_delivery'].includes(selectedOrder.orderStatus) && (
                  <div
                    style={{
                      backgroundColor: '#eff6ff',
                      border: '1px solid #bfdbfe',
                      padding: '0.85rem 1rem',
                      borderRadius: '6px',
                      marginBottom: '1.25rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#1e40af' }}>
                        🛵 ASSIGN DELIVERY PARTNER (WHATSAPP NOTIFIES CUSTOMER)
                      </span>
                      {(selectedOrder.deliveryBoyId?.name || selectedOrder.assignedDeliveryBoyName) && (
                        <span style={{ fontSize: '0.75rem', fontWeight: '600', color: '#166534', backgroundColor: '#dcfce7', padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                          Current: {selectedOrder.deliveryBoyId?.name || selectedOrder.assignedDeliveryBoyName}
                        </span>
                      )}
                    </div>

                    {deliveryBoys.length === 0 ? (
                      <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0 }}>
                        No active delivery boys available. Add or activate a delivery boy in the Delivery Boys page.
                      </p>
                    ) : (
                      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                        <select
                          value={selectedRiderId}
                          onChange={(e) => setSelectedRiderId(e.target.value)}
                          style={{
                            flex: 1,
                            minWidth: '200px',
                            padding: '0.5rem 0.75rem',
                            border: '1px solid #93c5fd',
                            borderRadius: '6px',
                            backgroundColor: '#fff',
                            fontSize: '0.85rem'
                          }}
                        >
                          <option value="">-- Select Active Delivery Boy --</option>
                          {deliveryBoys.map((boy) => (
                            <option key={boy._id} value={boy._id}>
                              {boy.name} ({boy.phone})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={assigningRider || !selectedRiderId}
                          onClick={handleAssignDeliveryBoy}
                          className="btn-primary"
                          style={{ backgroundColor: '#1d4ed8', padding: '0.5rem 1rem', fontSize: '0.85rem' }}
                        >
                          {assigningRider ? 'Assigning...' : 'Assign & Save'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

              {/* Items List */}
              <div style={{ marginBottom: '1.25rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)' }}>ORDER ITEMS</span>
                <div style={{ border: '1px solid var(--border)', borderRadius: '6px', marginTop: '0.5rem', overflow: 'hidden' }}>
                  {selectedOrder.items.map((it, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '0.65rem 0.85rem',
                        borderBottom: idx < selectedOrder.items.length - 1 ? '1px solid var(--border)' : 'none',
                        fontSize: '0.9rem'
                      }}
                    >
                      <div>
                        <strong>{it.name}</strong> <span style={{ color: 'var(--text-muted)' }}>×{it.quantity}</span>
                      </div>
                      <div>{formatPrice(it.itemTotal)}</div>
                    </div>
                  ))}

                  {/* Financial Breakdown */}
                  <div style={{ backgroundColor: 'var(--bg-main)', padding: '0.75rem 0.85rem', borderTop: '1px solid var(--border)', fontSize: '0.85rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span>Subtotal:</span>
                      <span>{formatPrice(selectedOrder.subtotal)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span>Delivery Fee:</span>
                      <span>{formatPrice(selectedOrder.deliveryFee)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '700', fontSize: '1rem', marginTop: '0.4rem', borderTop: '1px dashed var(--border)', paddingTop: '0.4rem' }}>
                      <span>Grand Total:</span>
                      <span style={{ color: 'var(--primary)' }}>{formatPrice(selectedOrder.total)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Status Audit Trail */}
              {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 && (
                <div>
                  <span style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)' }}>STATUS TIMELINE</span>
                  <div style={{ marginTop: '0.5rem', maxHeight: '120px', overflowY: 'auto' }}>
                    {selectedOrder.statusHistory.map((h, i) => (
                      <div key={i} style={{ fontSize: '0.75rem', padding: '0.3rem 0', color: 'var(--text-muted)', borderBottom: '1px dotted var(--border)' }}>
                        <span style={{ fontWeight: '600', color: 'var(--text-main)', textTransform: 'uppercase' }}>{h.status}:</span> {h.note} — {new Date(h.timestamp).toLocaleTimeString()}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrdersPage;
