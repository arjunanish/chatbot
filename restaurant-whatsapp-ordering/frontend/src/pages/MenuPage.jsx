import { useState, useEffect } from 'react';
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  getSettings
} from '../api/restaurantApi';

const MenuPage = () => {
  const [activeTab, setActiveTab] = useState('items'); // 'items' | 'categories'
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [currency, setCurrency] = useState('₹');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Modal / Form States
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [catFormData, setCatFormData] = useState({ name: '', description: '', displayOrder: 0, active: true });

  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemFormData, setItemFormData] = useState({
    categoryId: '',
    name: '',
    description: '',
    price: '',
    image: '',
    available: true,
    active: true
  });

  const fetchData = async () => {
    try {
      const [catsRes, itemsRes, settingsRes] = await Promise.all([
        getCategories({ all: true }),
        getMenuItems({ all: true }),
        getSettings()
      ]);

      setCategories(catsRes.data?.data?.categories || []);
      setItems(itemsRes.data?.data?.items || []);

      const backendCurrency = settingsRes.data?.data?.settings?.currency;
      // Sanitize: if currency is empty, undefined, or accidentally numeric like "40", default to "₹"
      if (backendCurrency && backendCurrency !== '40') {
        setCurrency(backendCurrency);
      } else {
        setCurrency('₹');
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to load menu catalog data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showFeedback = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 4000);
  };

  /* ---------------- CATEGORY ACTIONS ---------------- */
  const handleOpenCatModal = (cat = null) => {
    if (cat) {
      setEditingCategory(cat);
      setCatFormData({
        name: cat.name,
        description: cat.description || '',
        displayOrder: cat.displayOrder || 0,
        active: cat.active !== undefined ? cat.active : true
      });
    } else {
      setEditingCategory(null);
      setCatFormData({ name: '', description: '', displayOrder: categories.length + 1, active: true });
    }
    setShowCatModal(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      if (editingCategory) {
        await updateCategory(editingCategory._id, catFormData);
        showFeedback('success', `Category "${catFormData.name}" updated successfully.`);
      } else {
        await createCategory(catFormData);
        showFeedback('success', `Category "${catFormData.name}" created successfully.`);
      }
      setShowCatModal(false);
      fetchData();
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to save category.');
    }
  };

  const handleDeleteCategory = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete category "${name}"?`)) return;
    try {
      await deleteCategory(id);
      showFeedback('success', 'Category deleted successfully.');
      fetchData();
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to delete category.');
    }
  };

  /* ---------------- MENU ITEM ACTIONS ---------------- */
  const handleOpenItemModal = (item = null) => {
    if (categories.length === 0) {
      showFeedback('error', 'Please create at least one category before adding menu items.');
      return;
    }

    if (item) {
      setEditingItem(item);
      setItemFormData({
        categoryId: item.categoryId?._id || item.categoryId || categories[0]._id,
        name: item.name,
        description: item.description || '',
        price: item.price,
        image: item.image || '',
        available: item.available !== undefined ? item.available : true,
        active: item.active !== undefined ? item.active : true
      });
    } else {
      setEditingItem(null);
      setItemFormData({
        categoryId: selectedCategoryFilter !== 'all' ? selectedCategoryFilter : categories[0]._id,
        name: '',
        description: '',
        price: '',
        image: '',
        available: true,
        active: true
      });
    }
    setShowItemModal(true);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...itemFormData,
        price: Number(itemFormData.price)
      };

      if (editingItem) {
        await updateMenuItem(editingItem._id, payload);
        showFeedback('success', `Menu item "${itemFormData.name}" updated.`);
      } else {
        await createMenuItem(payload);
        showFeedback('success', `Menu item "${itemFormData.name}" added.`);
      }
      setShowItemModal(false);
      fetchData();
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to save menu item.');
    }
  };

  const handleToggleItemAvailability = async (item) => {
    try {
      const updated = !item.available;
      await updateMenuItem(item._id, { available: updated });
      setItems((prev) =>
        prev.map((it) => (it._id === item._id ? { ...it, available: updated } : it))
      );
      showFeedback('success', `"${item.name}" marked as ${updated ? 'In Stock' : 'Sold Out'}.`);
    } catch (err) {
      showFeedback('error', 'Failed to toggle availability.');
    }
  };

  const handleDeleteItem = async (id, name) => {
    if (!window.confirm(`Delete menu item "${name}"?`)) return;
    try {
      await deleteMenuItem(id);
      showFeedback('success', 'Menu item deleted.');
      fetchData();
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to delete menu item.');
    }
  };

  const filteredItems = items.filter((item) => {
    if (selectedCategoryFilter === 'all') return true;
    const catId = item.categoryId?._id || item.categoryId;
    return catId === selectedCategoryFilter;
  });

  if (loading) {
    return (
      <div className="card">
        <h3>Loading Menu Catalog...</h3>
      </div>
    );
  }

  return (
    <div>
      {/* Header & Main Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: '700' }}>🍽️ Menu & Category Management</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Manage the dishes, drinks, categories, and live availability shown to WhatsApp customers
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {activeTab === 'items' ? (
            <button onClick={() => handleOpenItemModal()} className="btn-primary">
              + Add Menu Item
            </button>
          ) : (
            <button onClick={() => handleOpenCatModal()} className="btn-primary">
              + Add Category
            </button>
          )}
        </div>
      </div>

      {message.text && (
        <div className={message.type === 'success' ? 'alert-success' : 'alert-error'}>
          {message.text}
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div style={{ display: 'flex', gap: '1rem', borderBottom: '2px solid var(--border)', marginBottom: '1.5rem' }}>
        <button
          onClick={() => setActiveTab('items')}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'none',
            border: 'none',
            fontWeight: activeTab === 'items' ? '700' : '500',
            color: activeTab === 'items' ? 'var(--primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'items' ? '2px solid var(--primary)' : 'none',
            marginBottom: '-2px',
            fontSize: '1rem'
          }}
        >
          🍔 Menu Items ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('categories')}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'none',
            border: 'none',
            fontWeight: activeTab === 'categories' ? '700' : '500',
            color: activeTab === 'categories' ? 'var(--primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'categories' ? '2px solid var(--primary)' : 'none',
            marginBottom: '-2px',
            fontSize: '1rem'
          }}
        >
          📁 Categories ({categories.length})
        </button>
      </div>

      {/* ================= ITEMS TAB ================= */}
      {activeTab === 'items' && (
        <div>
          {/* Category Filter Pills */}
          <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
            <button
              onClick={() => setSelectedCategoryFilter('all')}
              style={{
                padding: '0.4rem 0.85rem',
                borderRadius: '20px',
                border: '1px solid var(--border)',
                backgroundColor: selectedCategoryFilter === 'all' ? 'var(--primary)' : '#fff',
                color: selectedCategoryFilter === 'all' ? '#fff' : 'var(--text-main)',
                fontSize: '0.85rem',
                fontWeight: '600'
              }}
            >
              All Items ({items.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                onClick={() => setSelectedCategoryFilter(cat._id)}
                style={{
                  padding: '0.4rem 0.85rem',
                  borderRadius: '20px',
                  border: '1px solid var(--border)',
                  backgroundColor: selectedCategoryFilter === cat._id ? 'var(--primary)' : '#fff',
                  color: selectedCategoryFilter === cat._id ? '#fff' : 'var(--text-main)',
                  fontSize: '0.85rem',
                  fontWeight: '600'
                }}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="card">
            {filteredItems.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                No menu items found. Click <strong>+ Add Menu Item</strong> to create one.
              </p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Dish / Item</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Availability</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((item) => (
                      <tr key={item._id}>
                        <td>
                          <div style={{ fontWeight: '600' }}>{item.name}</div>
                          {item.description && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {item.description}
                            </div>
                          )}
                        </td>
                        <td>
                          <span style={{ fontSize: '0.85rem', backgroundColor: '#f1f5f9', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                            {item.categoryId?.name || 'Uncategorized'}
                          </span>
                        </td>
                        <td>
                          <strong>{currency}{item.price}</strong>
                        </td>
                        <td>
                          <button
                            onClick={() => handleToggleItemAvailability(item)}
                            style={{
                              padding: '0.25rem 0.6rem',
                              borderRadius: '4px',
                              border: 'none',
                              fontSize: '0.75rem',
                              fontWeight: '600',
                              backgroundColor: item.available ? '#dcfce7' : '#fee2e2',
                              color: item.available ? '#15803d' : '#b91c1c'
                            }}
                          >
                            {item.available ? '🟢 In Stock' : '🔴 Sold Out'}
                          </button>
                        </td>
                        <td>
                          <span style={{ fontSize: '0.8rem', color: item.active ? '#10b981' : '#94a3b8' }}>
                            {item.active ? 'Active' : 'Hidden'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button
                              onClick={() => handleOpenItemModal(item)}
                              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff' }}
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteItem(item._id, item.name)}
                              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', borderRadius: '4px', border: '1px solid #fca5a5', background: '#fff', color: '#dc2626' }}
                            >
                              Delete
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
        </div>
      )}

      {/* ================= CATEGORIES TAB ================= */}
      {activeTab === 'categories' && (
        <div className="card">
          {categories.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
              No categories created yet. Click <strong>+ Add Category</strong> to create your first one.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Category Name</th>
                    <th>Description</th>
                    <th>Items Count</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => {
                    const count = items.filter((it) => (it.categoryId?._id || it.categoryId) === cat._id).length;
                    return (
                      <tr key={cat._id}>
                        <td>
                          <span style={{ fontWeight: '700', color: 'var(--primary)' }}>{cat.displayOrder}</span>
                        </td>
                        <td>
                          <strong>{cat.name}</strong>
                        </td>
                        <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                          {cat.description || '—'}
                        </td>
                        <td>
                          <span style={{ fontSize: '0.85rem', fontWeight: '600' }}>{count} items</span>
                        </td>
                        <td>
                          <span style={{
                            fontSize: '0.75rem',
                            fontWeight: '600',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            backgroundColor: cat.active ? '#dcfce7' : '#f1f5f9',
                            color: cat.active ? '#15803d' : '#64748b'
                          }}>
                            {cat.active ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button
                              onClick={() => handleOpenCatModal(cat)}
                              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff' }}
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteCategory(cat._id, cat.name)}
                              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', borderRadius: '4px', border: '1px solid #fca5a5', background: '#fff', color: '#dc2626' }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================= CATEGORY MODAL ================= */}
      {showCatModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>{editingCategory ? 'Edit Category' : 'Add New Category'}</h3>
            <form onSubmit={handleSaveCategory} style={{ marginTop: '1rem' }}>
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Category Name *</label>
                <input
                  type="text"
                  required
                  value={catFormData.name}
                  onChange={(e) => setCatFormData({ ...catFormData, name: e.target.value })}
                  placeholder="e.g. Burgers, Pizzas, Beverages"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Description</label>
                <input
                  type="text"
                  value={catFormData.description}
                  onChange={(e) => setCatFormData({ ...catFormData, description: e.target.value })}
                  placeholder="Short description for customers"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Display Order (Priority)</label>
                <input
                  type="number"
                  min="0"
                  value={catFormData.displayOrder}
                  onChange={(e) => setCatFormData({ ...catFormData, displayOrder: Number(e.target.value) })}
                />
              </div>

              <div className="toggle-group" style={{ marginBottom: '1.5rem' }}>
                <input
                  type="checkbox"
                  id="catActive"
                  checked={catFormData.active}
                  onChange={(e) => setCatFormData({ ...catFormData, active: e.target.checked })}
                />
                <label htmlFor="catActive">Category is Active & Visible</label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  style={{ padding: '0.6rem 1rem', border: '1px solid #cbd5e1', background: '#fff', borderRadius: '6px' }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingCategory ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MENU ITEM MODAL ================= */}
      {showItemModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>{editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}</h3>
            <form onSubmit={handleSaveItem} style={{ marginTop: '1rem' }}>
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Parent Category *</label>
                <select
                  required
                  value={itemFormData.categoryId}
                  onChange={(e) => setItemFormData({ ...itemFormData, categoryId: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Item Name *</label>
                <input
                  type="text"
                  required
                  value={itemFormData.name}
                  onChange={(e) => setItemFormData({ ...itemFormData, name: e.target.value })}
                  placeholder="e.g. Smoky BBQ Chicken Burger"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Price ({currency}) *</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={itemFormData.price}
                  onChange={(e) => setItemFormData({ ...itemFormData, price: e.target.value })}
                  placeholder="e.g. 199"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Description</label>
                <textarea
                  rows="2"
                  value={itemFormData.description}
                  onChange={(e) => setItemFormData({ ...itemFormData, description: e.target.value })}
                  placeholder="Ingredients or details"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Image URL (Optional)</label>
                <input
                  type="url"
                  value={itemFormData.image}
                  onChange={(e) => setItemFormData({ ...itemFormData, image: e.target.value })}
                  placeholder="https://..."
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <div className="toggle-group">
                  <input
                    type="checkbox"
                    id="itemAvailable"
                    checked={itemFormData.available}
                    onChange={(e) => setItemFormData({ ...itemFormData, available: e.target.checked })}
                  />
                  <label htmlFor="itemAvailable" style={{ fontSize: '0.85rem' }}>In Stock</label>
                </div>
                <div className="toggle-group">
                  <input
                    type="checkbox"
                    id="itemActive"
                    checked={itemFormData.active}
                    onChange={(e) => setItemFormData({ ...itemFormData, active: e.target.checked })}
                  />
                  <label htmlFor="itemActive" style={{ fontSize: '0.85rem' }}>Active Item</label>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setShowItemModal(false)}
                  style={{ padding: '0.6rem 1rem', border: '1px solid #cbd5e1', background: '#fff', borderRadius: '6px' }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingItem ? 'Save Item' : 'Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MenuPage;