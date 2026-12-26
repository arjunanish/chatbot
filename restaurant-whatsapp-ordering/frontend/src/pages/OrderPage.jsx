import { useState, useEffect, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { getPublicRestaurantMenu, createPublicOrder } from '../api/publicApi';

const getCategoryVisual = (categoryName = '') => {
  const c = categoryName.toLowerCase();
  if (c.includes('burger') || c.includes('sandwich')) {
    return {
      icon: '🍔',
      backdrop: 'from-[#3a2214] via-[#261710] to-[#140e0b]',
      accent: 'text-amber-300'
    };
  }
  if (c.includes('pizza') || c.includes('pasta')) {
    return {
      icon: '🍕',
      backdrop: 'from-[#3b1c17] via-[#271310] to-[#140d0b]',
      accent: 'text-orange-300'
    };
  }
  if (c.includes('noodle') || c.includes('chinese') || c.includes('momos') || c.includes('wok')) {
    return {
      icon: '🍜',
      backdrop: 'from-[#362512] via-[#23180d] to-[#130e0a]',
      accent: 'text-amber-200'
    };
  }
  if (
    c.includes('drink') ||
    c.includes('beverage') ||
    c.includes('shake') ||
    c.includes('juice') ||
    c.includes('tea') ||
    c.includes('coffee')
  ) {
    return {
      icon: '🥤',
      backdrop: 'from-[#182c2c] via-[#122021] to-[#0c1314]',
      accent: 'text-teal-200'
    };
  }
  if (c.includes('biryani') || c.includes('rice') || c.includes('meal') || c.includes('thali')) {
    return {
      icon: '🍚',
      backdrop: 'from-[#3c2b12] via-[#261c0e] to-[#14100b]',
      accent: 'text-yellow-300'
    };
  }
  if (c.includes('dessert') || c.includes('sweet') || c.includes('cake') || c.includes('ice')) {
    return {
      icon: '🍰',
      backdrop: 'from-[#381c26] via-[#25131b] to-[#140c10]',
      accent: 'text-rose-200'
    };
  }
  if (c.includes('grill') || c.includes('bbq') || c.includes('kebab') || c.includes('chicken') || c.includes('meat')) {
    return {
      icon: '🍗',
      backdrop: 'from-[#3d2113] via-[#28160e] to-[#140d0a]',
      accent: 'text-amber-300'
    };
  }
  if (c.includes('starter') || c.includes('snack') || c.includes('fries') || c.includes('side')) {
    return {
      icon: '🍟',
      backdrop: 'from-[#282b16] via-[#1c1e11] to-[#11120c]',
      accent: 'text-lime-200'
    };
  }
  return {
    icon: '🍽️',
    backdrop: 'from-[#342618] via-[#221911] to-[#130f0c]',
    accent: 'text-amber-300'
  };
};

const OrderPage = () => {
  const { restaurantId } = useParams();
  const [searchParams] = useSearchParams();
  const phoneFromQuery = searchParams.get('phone') || '';

  const [restaurant, setRestaurant] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Navigation View State:
  // selectedCategoryId === null && !showAllMenu => Category Cards Landing View
  // selectedCategoryId !== null => Specific Category Dishes View
  // showAllMenu === true => Full Menu View across categories
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [showAllMenu, setShowAllMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Cart & Checkout Modal/Bottom-Sheet State
  const [cart, setCart] = useState({});
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // Checkout Form
  const [orderType, setOrderType] = useState('Delivery');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState(phoneFromQuery.replace(/[^\d+]/g, ''));
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  // Order Success Receipt
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    let mounted = true;
    const fetchMenu = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const res = await getPublicRestaurantMenu(restaurantId);
        if (!mounted) return;
        const restData = res.data?.data?.restaurant;
        const catsData = res.data?.data?.categories || [];
        setRestaurant(restData);
        setCategories(catsData);

        if (restData?.name) {
          document.title = `${restData.name} — Order Online`;
        }

        if (restData && restData.deliveryEnabled === false && restData.pickupEnabled !== false) {
          setOrderType('Pickup');
        }
      } catch (err) {
        if (!mounted) return;
        setLoadError(
          err.response?.data?.message || 'Unable to load this restaurant menu. Please check the link.'
        );
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchMenu();
    return () => {
      mounted = false;
    };
  }, [restaurantId]);

  const currency = restaurant?.currency || '₹';

  // Cart Helpers
  const addToCart = (item) => {
    if (!restaurant?.isBotActive) return;
    setCart((prev) => {
      const existing = prev[item._id];
      const nextQty = existing ? existing.quantity + 1 : 1;
      return {
        ...prev,
        [item._id]: {
          menuItemId: item._id,
          name: item.name,
          price: Number(item.price) || 0,
          image: item.image || '',
          quantity: nextQty
        }
      };
    });
  };

  const decrementFromCart = (itemId) => {
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      if (existing.quantity <= 1) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return {
        ...prev,
        [itemId]: { ...existing, quantity: existing.quantity - 1 }
      };
    });
  };

  const cartItems = useMemo(() => Object.values(cart), [cart]);
  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, it) => sum + it.quantity, 0),
    [cartItems]
  );
  const subtotal = useMemo(
    () => cartItems.reduce((sum, it) => sum + it.price * it.quantity, 0),
    [cartItems]
  );

  const deliveryFee =
    orderType === 'Delivery' && subtotal > 0 ? Number(restaurant?.deliveryFee) || 0 : 0;
  const grandTotal = subtotal + deliveryFee;

  const totalDishesCount = useMemo(
    () => categories.reduce((sum, c) => sum + (c.items?.length || 0), 0),
    [categories]
  );

  const selectedCategory = useMemo(
    () => categories.find((cat) => cat._id === selectedCategoryId) || null,
    [categories, selectedCategoryId]
  );

  const isSearching = searchQuery.trim().length > 0;
  const isCategoryLandingView = !selectedCategoryId && !showAllMenu && !isSearching;

  const displayedCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = selectedCategoryId
      ? categories.filter((cat) => cat._id === selectedCategoryId)
      : categories;

    return base
      .map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (it) =>
            !q ||
            it.name?.toLowerCase().includes(q) ||
            it.description?.toLowerCase().includes(q)
        )
      }))
      .filter((cat) => cat.items.length > 0);
  }, [categories, selectedCategoryId, searchQuery]);

  const handleOpenCategory = (catId) => {
    setSelectedCategoryId(catId);
    setShowAllMenu(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToCategories = () => {
    setSelectedCategoryId(null);
    setShowAllMenu(false);
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewFullMenu = () => {
    setSelectedCategoryId(null);
    setShowAllMenu(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCheckoutDrawer = () => {
    setCheckoutError('');
    setIsCheckoutOpen(true);
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setCheckoutError('');

    if (cartItems.length === 0) {
      setCheckoutError('Please add at least one item to place an order.');
      return;
    }

    if (!customerName.trim()) {
      setCheckoutError('Please enter your name.');
      return;
    }

    const cleanDigits = customerPhone.replace(/\D/g, '');
    if (cleanDigits.length < 8) {
      setCheckoutError('Please enter a valid WhatsApp phone number.');
      return;
    }

    if (orderType === 'Delivery' && deliveryAddress.trim().length < 5) {
      setCheckoutError('Please enter your complete delivery address.');
      return;
    }

    const minOrder = Number(restaurant?.minOrderAmount) || 0;
    if (subtotal < minOrder) {
      setCheckoutError(`Minimum order amount is ${currency}${minOrder}. Please add more items.`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        restaurantId,
        customerPhone: cleanDigits,
        customerName: customerName.trim(),
        orderType,
        deliveryAddress: orderType === 'Delivery' ? deliveryAddress.trim() : '',
        items: cartItems.map((it) => ({
          menuItemId: it.menuItemId,
          name: it.name,
          price: it.price,
          quantity: it.quantity
        })),
        totalAmount: grandTotal
      };

      const res = await createPublicOrder(payload);
      const created = res.data?.data?.order;
      setConfirmedOrder(created);
      setCart({});
      setIsCheckoutOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setCheckoutError(err.response?.data?.message || 'Unable to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // ================= LOADING SKELETON =================
  if (loading) {
    return (
      <div className="font-modern min-h-screen bg-[#110e0c] px-4 py-8 text-stone-100">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="h-56 animate-pulse rounded-3xl bg-[#1d1814] ring-1 ring-amber-200/10" />
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            <div className="h-44 animate-pulse rounded-2xl bg-[#1d1814]" />
            <div className="h-44 animate-pulse rounded-2xl bg-[#1d1814]" />
            <div className="h-44 animate-pulse rounded-2xl bg-[#1d1814]" />
            <div className="h-44 animate-pulse rounded-2xl bg-[#1d1814]" />
          </div>
        </div>
      </div>
    );
  }

  // ================= ERROR STATE =================
  if (loadError || !restaurant) {
    return (
      <div className="font-modern flex min-h-screen items-center justify-center bg-[#110e0c] px-4">
        <div className="w-full max-w-md rounded-3xl border border-amber-500/20 bg-[#1a1512] p-8 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 text-3xl ring-1 ring-amber-400/25">
            🍽️
          </div>
          <h1 className="font-editorial text-2xl font-bold text-[#f6efe6]">Store Unavailable</h1>
          <p className="mt-2 text-sm text-stone-400">{loadError || 'Restaurant could not be found.'}</p>
        </div>
      </div>
    );
  }

  // ================= ORDER SUCCESS SCREEN =================
  if (confirmedOrder) {
    return (
      <div className="font-modern min-h-screen bg-gradient-to-b from-[#16110d] via-[#110e0c] to-[#0b0908] px-4 py-10 sm:py-14">
        <div className="animate-slide-up mx-auto max-w-xl rounded-3xl border border-amber-500/25 bg-[#1b1613] p-6 text-stone-100 shadow-2xl sm:p-8">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-3xl ring-1 ring-emerald-400/35">
            ✅
          </div>

          <div className="text-center">
            <span className="inline-block rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-300">
              Order Confirmed
            </span>
            <h1 className="font-editorial mt-3 text-3xl font-bold tracking-wide text-[#faf3ea] sm:text-4xl">
              {restaurant.name}
            </h1>
            <p className="mt-1.5 text-sm text-stone-400">
              Thank you, <span className="font-semibold text-amber-200">{confirmedOrder.customerName}</span>. Our kitchen has received your order.
            </p>
          </div>

          <div className="mt-6 rounded-2xl border border-amber-400/20 bg-[#120f0c] p-5 text-center shadow-inner">
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-stone-400">
              Order Reference
            </div>
            <div className="mt-1 text-2xl font-extrabold tracking-tight text-amber-400">
              #{confirmedOrder.orderNumber}
            </div>
          </div>

          {/* Ordered Items Breakdown */}
          <div className="mt-6 rounded-2xl border border-stone-800 bg-[#15110e] p-5">
            <div className="mb-3 flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-stone-400">
              <span>Order Summary</span>
              <span className="text-amber-300">
                {confirmedOrder.orderType === 'delivery' ? '🛵 Home Delivery' : '🥡 Self Pickup'}
              </span>
            </div>

            <div className="space-y-2.5">
              {(confirmedOrder.items || []).map((it, idx) => (
                <div key={idx} className="flex items-center justify-between text-sm">
                  <span className="text-stone-200">
                    {it.name} <span className="text-stone-500">× {it.quantity}</span>
                  </span>
                  <span className="font-semibold text-amber-200">
                    {currency}{Number(it.itemTotal).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-dashed border-stone-800 pt-3 text-sm">
              <div className="flex justify-between text-stone-400">
                <span>Subtotal</span>
                <span>{currency}{Number(confirmedOrder.subtotal).toLocaleString()}</span>
              </div>
              {confirmedOrder.orderType === 'delivery' && (
                <div className="flex justify-between text-stone-400">
                  <span>Delivery Fee</span>
                  <span>{currency}{Number(confirmedOrder.deliveryFee || 0).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between pt-1.5 text-base font-extrabold text-[#faf3ea]">
                <span>Total ({confirmedOrder.paymentMode || 'Cash on Delivery'})</span>
                <span className="text-emerald-400">
                  {currency}{Number(confirmedOrder.total).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {confirmedOrder.orderType === 'delivery' && confirmedOrder.deliveryAddress && (
            <div className="mt-4 rounded-xl border border-stone-800 bg-[#15110e] px-4 py-3 text-xs text-stone-300">
              <span className="font-bold text-amber-300">📍 Delivery Address: </span>
              {confirmedOrder.deliveryAddress}
            </div>
          )}

          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-200">
            <span className="text-lg leading-none">💬</span>
            <div>
              <p className="font-bold text-emerald-300">Live updates on WhatsApp</p>
              <p className="mt-0.5 text-emerald-200/80">
                A confirmation has been sent to <span className="font-semibold text-white">{confirmedOrder.customerPhone}</span>. We’ll notify you as your meal is prepared.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              handleBackToCategories();
            }}
            className="mt-6 w-full rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 py-3.5 text-sm font-extrabold text-[#1a1209] shadow-lg shadow-amber-500/15 transition hover:from-amber-400 hover:to-amber-300 active:scale-[0.99]"
          >
            Back to Categories & Order More
          </button>
        </div>
      </div>
    );
  }

  const isOpen = restaurant.isBotActive === true;

  return (
    <div className="font-modern min-h-screen bg-[#110e0c] text-[#f5efe6] pb-28">
      {/* ================= LUXURY EDITORIAL HERO BANNER ================= */}
      <header className="relative overflow-hidden border-b border-amber-500/15 bg-gradient-to-b from-[#1e1712] via-[#17120e] to-[#110e0c]">
        {/* Ambient golden/amber architectural glow */}
        <div className="pointer-events-none absolute -top-28 right-1/4 h-72 w-72 rounded-full bg-amber-500/12 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-orange-700/12 blur-3xl" />

        <div className="relative mx-auto max-w-6xl px-4 pt-6 pb-7 sm:px-6 lg:px-8 lg:pt-9 lg:pb-10">
          {/* Top Bar inside Hero: Logo + Status Pill + Fulfillment Highlights */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              {restaurant.logo ? (
                <img
                  src={restaurant.logo}
                  alt={restaurant.name}
                  className="h-14 w-14 shrink-0 rounded-2xl border border-amber-300/35 object-cover shadow-lg sm:h-16 sm:w-16"
                />
              ) : (
                <div className="font-editorial flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-amber-400/40 bg-gradient-to-br from-[#3a2a18] via-[#261b10] to-[#17110b] text-2xl font-bold text-amber-300 shadow-lg sm:h-16 sm:w-16 sm:text-3xl">
                  {restaurant.name?.charAt(0)?.toUpperCase() || '🍽️'}
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {isOpen ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-emerald-300">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      </span>
                      Open for Orders
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
                      ● Currently Closed
                    </span>
                  )}

                  {restaurant.openingHours && (
                    <span className="text-xs font-medium text-stone-400">
                      • {restaurant.openingHours}
                    </span>
                  )}
                </div>

                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.22em] text-amber-400/90">
                  Direct Table & Doorstep Ordering
                </p>
              </div>
            </div>

            {/* Editorial Highlights / Cash on Delivery Badge */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 font-semibold text-amber-200">
                💵 Cash on Delivery / Pickup
              </span>
              {restaurant.deliveryEnabled !== false && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-700 bg-[#1c1612] px-3 py-1.5 font-medium text-stone-300">
                  🛵 Delivery {restaurant.deliveryFee > 0 ? `${currency}${restaurant.deliveryFee}` : 'Free'}
                </span>
              )}
              {restaurant.minOrderAmount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-700 bg-[#1c1612] px-3 py-1.5 font-medium text-stone-300">
                  Min {currency}{restaurant.minOrderAmount}
                </span>
              )}
            </div>
          </div>

          {/* Editorial Title + Tagline + Location */}
          <div className="mt-6 max-w-3xl">
            <h1 className="font-editorial text-3xl font-bold tracking-tight text-[#fbf5ed] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Welcome to <span className="text-amber-300">{restaurant.name}</span>
            </h1>

            <p className="mt-2.5 text-sm leading-relaxed text-stone-300/90 sm:text-base">
              {restaurant.tagline ||
                'Freshly prepared signature dishes crafted with care — browse our categories and order effortlessly.'}
              {restaurant.address && (
                <span className="mt-1 block text-xs text-stone-400 sm:mt-0 sm:ml-2 sm:inline">
                  • 📍 {restaurant.address}
                </span>
              )}
            </p>
          </div>

          {/* Sleek Search Bar inside Hero */}
          <div className="relative mt-6 max-w-2xl">
            <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-amber-300/75">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4.5 w-4.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
                />
              </svg>
            </span>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search signature dishes at ${restaurant.name}...`}
              className="w-full rounded-2xl border border-amber-200/15 bg-[#1b1612]/90 py-3.5 pr-11 pl-11 text-sm text-[#f7f0e6] placeholder-stone-400 shadow-inner backdrop-blur-md transition focus:border-amber-400/60 focus:bg-[#221c17] focus:outline-none"
            />

            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-3 my-auto flex h-7 w-7 items-center justify-center rounded-full bg-stone-700/80 text-xs font-bold text-stone-100 transition hover:bg-amber-500 hover:text-stone-950"
              >
                ×
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Closed Notice */}
      {!isOpen && (
        <div className="mx-auto mt-5 max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-rose-500/30 bg-rose-950/40 px-4 py-3 text-sm font-medium text-rose-200">
            🔴 <strong className="text-rose-100">Currently Closed:</strong> Online ordering is paused right now. Feel free to explore our menu and check back soon.
          </div>
        </div>
      )}

      {/* ================= MAIN CONTENT AREA ================= */}
      <main className="mx-auto max-w-6xl px-4 pt-7 sm:px-6 lg:px-8 lg:pt-9">
        {isCategoryLandingView ? (
          /* ---------------- 1. CATEGORY CARDS LANDING VIEW ---------------- */
          <section className="animate-slide-up">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">
                  Our Culinary Collection
                </p>
                <h2 className="font-editorial mt-1 text-2xl font-bold text-[#faf3ea] sm:text-3xl">
                  Browse by Category
                </h2>
              </div>

              {totalDishesCount > 0 && (
                <button
                  type="button"
                  onClick={handleViewFullMenu}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-[#1c1713] px-4 py-2 text-xs font-bold text-amber-300 transition hover:border-amber-400 hover:bg-amber-500/15"
                >
                  View Full Menu ({totalDishesCount}) →
                </button>
              )}
            </div>

            {categories.length === 0 ? (
              <div className="rounded-3xl border border-stone-800 bg-[#191512] p-12 text-center">
                <div className="text-4xl">🍽️</div>
                <p className="font-editorial mt-3 text-2xl font-bold text-stone-200">
                  Menu Coming Soon
                </p>
                <p className="mt-1 text-xs text-stone-400">
                  No categories are active at the moment.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
                {categories.map((cat) => {
                  const visual = getCategoryVisual(cat.name);
                  const coverImage =
                    cat.image || cat.items?.find((it) => Boolean(it.image))?.image || '';

                  return (
                    <button
                      key={cat._id}
                      type="button"
                      onClick={() => handleOpenCategory(cat._id)}
                      className="group relative flex h-44 flex-col justify-end overflow-hidden rounded-2xl border border-amber-200/15 bg-[#1b1612] text-left shadow-lg transition-all duration-300 hover:-translate-y-1 hover:border-amber-400/50 hover:shadow-2xl hover:shadow-amber-950/40 active:scale-[0.98] sm:h-56 sm:rounded-3xl"
                    >
                      {/* Backdrop Image or Rich Espresso Editorial Gradient */}
                      {coverImage ? (
                        <>
                          <img
                            src={coverImage}
                            alt={cat.name}
                            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0e0b09] via-[#120e0b]/65 to-[#120e0b]/20" />
                        </>
                      ) : (
                        <>
                          <div
                            className={`absolute inset-0 bg-gradient-to-br ${visual.backdrop} transition-transform duration-500 group-hover:scale-105`}
                          />
                          <div className="pointer-events-none absolute top-4 right-4 text-4xl opacity-85 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6 sm:top-5 sm:right-5 sm:text-5xl">
                            {visual.icon}
                          </div>
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0e0b09]/95 via-transparent to-transparent" />
                        </>
                      )}

                      {/* Category Label & Item Count */}
                      <div className="relative z-10 p-4 sm:p-5">
                        <span
                          className={`inline-block rounded-full border border-amber-300/25 bg-black/45 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm ${visual.accent}`}
                        >
                          {cat.items.length} {cat.items.length === 1 ? 'item' : 'items'}
                        </span>
                        <h3 className="font-editorial mt-2 line-clamp-2 text-xl font-bold leading-tight text-[#fcf6ee] sm:text-2xl">
                          {cat.name}
                        </h3>
                        <div className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-amber-300/90 opacity-90 transition-all group-hover:translate-x-1">
                          <span>Explore dishes</span>
                          <span>→</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* ---------------- 2. CATEGORY DISHES / FULL MENU / SEARCH VIEW ---------------- */
          <section className="animate-slide-up">
            {/* Top Back Bar & View Controls */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/90 pb-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleBackToCategories}
                  className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-[#1e1813] px-4 py-2 text-xs font-extrabold tracking-wide text-amber-300 shadow-sm transition hover:border-amber-400 hover:bg-amber-500 hover:text-[#17110b] active:scale-95 sm:text-sm"
                >
                  <span>←</span>
                  <span>Back to Categories</span>
                </button>

                {selectedCategory && !isSearching && (
                  <div>
                    <h2 className="font-editorial text-2xl font-bold text-[#fbf4eb] sm:text-3xl">
                      {selectedCategory.name}
                    </h2>
                    {selectedCategory.description && (
                      <p className="text-xs text-stone-400">{selectedCategory.description}</p>
                    )}
                  </div>
                )}

                {showAllMenu && !selectedCategory && !isSearching && (
                  <div>
                    <h2 className="font-editorial text-2xl font-bold text-[#fbf4eb] sm:text-3xl">
                      Full Menu
                    </h2>
                    <p className="text-xs text-stone-400">
                      All {totalDishesCount} dishes across {categories.length} categories
                    </p>
                  </div>
                )}

                {isSearching && (
                  <div>
                    <h2 className="font-editorial text-2xl font-bold text-[#fbf4eb] sm:text-3xl">
                      Results for “{searchQuery.trim()}”
                    </h2>
                  </div>
                )}
              </div>

              {selectedCategory && categories.length > 1 && (
                <button
                  type="button"
                  onClick={handleViewFullMenu}
                  className="text-xs font-semibold text-stone-400 underline-offset-4 transition hover:text-amber-300 hover:underline"
                >
                  View Full Menu ({totalDishesCount})
                </button>
              )}
            </div>

            {/* Dish Sections */}
            {displayedCategories.length === 0 ? (
              <div className="rounded-3xl border border-stone-800 bg-[#191411] p-12 text-center shadow-lg">
                <div className="text-4xl">🥗</div>
                <p className="font-editorial mt-3 text-2xl font-bold text-[#f7efe4]">
                  No dishes found
                </p>
                <p className="mt-1 text-xs text-stone-400">
                  Try another keyword or return to browse our categories.
                </p>
                <button
                  type="button"
                  onClick={handleBackToCategories}
                  className="mt-5 rounded-full bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-[#181108] transition hover:bg-amber-400"
                >
                  ← Back to Categories
                </button>
              </div>
            ) : (
              <div className="space-y-9">
                {displayedCategories.map((cat) => {
                  const visual = getCategoryVisual(cat.name);
                  return (
                    <div key={cat._id}>
                      {/* Category Subheader when showing Full Menu or Search Results */}
                      {(showAllMenu || isSearching || !selectedCategory) && (
                        <div className="mb-4 flex items-baseline justify-between border-b border-stone-800/70 pb-2">
                          <div>
                            <h3 className="font-editorial text-2xl font-bold text-amber-200 sm:text-3xl">
                              {cat.name}
                            </h3>
                            {cat.description && (
                              <p className="text-xs text-stone-400">{cat.description}</p>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-stone-500">
                            {cat.items.length} {cat.items.length === 1 ? 'dish' : 'dishes'}
                          </span>
                        </div>
                      )}

                      {/* Responsive Dish Cards Grid: 1 col on mobile, 2 cols on desktop */}
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
                        {cat.items.map((item) => {
                          const qtyInCart = cart[item._id]?.quantity || 0;
                          return (
                            <article
                              key={item._id}
                              className="group flex items-stretch justify-between gap-4 rounded-2xl border border-stone-800/90 bg-[#1a1512] p-4 shadow-md transition-all duration-200 hover:border-amber-500/35 hover:bg-[#201a16] hover:shadow-xl sm:p-5"
                            >
                              {/* Left: Dish Details */}
                              <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                                <div>
                                  <h4 className="text-base font-bold leading-snug text-[#fbf4eb] sm:text-[17px]">
                                    {item.name}
                                  </h4>
                                  <div className="mt-1.5 text-base font-extrabold text-amber-400">
                                    {currency}{Number(item.price).toLocaleString()}
                                  </div>
                                  {item.description && (
                                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-stone-400 sm:text-[13px]">
                                      {item.description}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Right: Food Thumbnail + Floating ADD / Stepper */}
                              <div className="relative flex shrink-0 flex-col items-center pb-2">
                                {item.image ? (
                                  <img
                                    src={item.image}
                                    alt={item.name}
                                    className="h-24 w-24 rounded-2xl border border-amber-200/15 object-cover shadow-md transition-transform duration-300 group-hover:scale-[1.03] sm:h-28 sm:w-28"
                                  />
                                ) : (
                                  <div
                                    className={`flex h-24 w-24 items-center justify-center rounded-2xl border border-amber-200/15 bg-gradient-to-br text-3xl shadow-md sm:h-28 sm:w-28 ${visual.backdrop}`}
                                  >
                                    {visual.icon}
                                  </div>
                                )}

                                <div className="z-10 -mt-4 w-24 sm:w-26">
                                  {qtyInCart === 0 ? (
                                    <button
                                      type="button"
                                      disabled={!isOpen}
                                      onClick={() => addToCart(item)}
                                      className={`w-full rounded-xl border px-3 py-1.5 text-xs font-extrabold tracking-wider shadow-lg transition-all duration-200 active:scale-95 ${
                                        isOpen
                                          ? 'border-amber-400/60 bg-[#251d15] text-amber-300 hover:border-amber-400 hover:bg-amber-400 hover:text-[#17110b]'
                                          : 'cursor-not-allowed border-stone-700 bg-stone-800 text-stone-500'
                                      }`}
                                    >
                                      ADD
                                    </button>
                                  ) : (
                                    <div className="flex w-full items-center justify-between rounded-xl bg-amber-400 px-1.5 py-1 text-[#17110b] shadow-lg transition-all duration-200">
                                      <button
                                        type="button"
                                        aria-label={`Decrease quantity of ${item.name}`}
                                        onClick={() => decrementFromCart(item._id)}
                                        className="flex h-6 w-6 items-center justify-center rounded-lg text-sm font-extrabold transition hover:bg-amber-500/70 active:scale-90"
                                      >
                                        −
                                      </button>
                                      <span className="text-xs font-extrabold">{qtyInCart}</span>
                                      <button
                                        type="button"
                                        aria-label={`Increase quantity of ${item.name}`}
                                        onClick={() => addToCart(item)}
                                        className="flex h-6 w-6 items-center justify-center rounded-lg text-sm font-extrabold transition hover:bg-amber-500/70 active:scale-90"
                                      >
                                        +
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* ================= FLOATING DARK/AMBER CART BAR ================= */}
      {totalCartCount > 0 && !isCheckoutOpen && (
        <div className="animate-slide-up fixed inset-x-4 bottom-4 z-30 mx-auto max-w-xl">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-[#1b1510]/95 px-4 py-3 text-[#fbf4eb] shadow-2xl shadow-black/60 backdrop-blur-md sm:px-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                {totalCartCount} {totalCartCount === 1 ? 'Item' : 'Items'} Selected
              </div>
              <div className="text-lg font-extrabold tracking-tight text-white">
                {currency}{subtotal.toLocaleString()}
                <span className="ml-1.5 text-[11px] font-normal text-stone-400">
                  {orderType === 'Delivery' && restaurant.deliveryFee > 0
                    ? `+ ${currency}${restaurant.deliveryFee} delivery`
                    : '• Cash on Delivery / Pickup'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={openCheckoutDrawer}
              className="shrink-0 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2.5 text-xs font-extrabold text-[#17110b] shadow-lg shadow-amber-500/20 transition hover:from-amber-300 hover:to-amber-400 active:scale-95 sm:px-5 sm:text-sm"
            >
              Proceed to Checkout →
            </button>
          </div>
        </div>
      )}

      {/* ================= RESPONSIVE CHECKOUT DRAWER / MODAL ================= */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="animate-slide-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-amber-400/20 bg-[#191411] text-[#f5efe6] shadow-2xl sm:rounded-3xl">
            {/* Mobile Drag Handle */}
            <div className="flex justify-center pt-2.5 sm:hidden">
              <div className="h-1 w-10 rounded-full bg-stone-600" />
            </div>

            {/* Modal Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-800 bg-[#191411]/95 px-5 py-4 backdrop-blur-sm">
              <div>
                <h2 className="font-editorial text-2xl font-bold text-[#fbf4eb]">
                  Checkout
                </h2>
                <p className="text-xs text-amber-300/85">{restaurant.name}</p>
              </div>
              <button
                type="button"
                aria-label="Close checkout"
                onClick={() => setIsCheckoutOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-800 text-sm font-bold text-stone-300 transition hover:bg-stone-700 hover:text-white"
              >
                ×
              </button>
            </div>

            <form onSubmit={handlePlaceOrder} className="space-y-5 p-5">
              {checkoutError && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-950/50 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                  {checkoutError}
                </div>
              )}

              {/* Selected Items with inline +/- controls */}
              <div>
                <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-stone-400">
                  <span>Your Selected Items</span>
                  <span>{totalCartCount} {totalCartCount === 1 ? 'item' : 'items'}</span>
                </div>

                <div className="divide-y divide-stone-800/80 rounded-2xl border border-stone-800 bg-[#120f0d] px-3.5">
                  {cartItems.map((it) => (
                    <div key={it.menuItemId} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-[#faf3ea]">{it.name}</div>
                        <div className="text-xs text-stone-400">
                          {currency}{it.price} × {it.quantity} ={' '}
                          <span className="font-bold text-amber-300">
                            {currency}{(it.price * it.quantity).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-[#1e1813] px-1.5 py-1">
                        <button
                          type="button"
                          onClick={() => decrementFromCart(it.menuItemId)}
                          className="flex h-6 w-6 items-center justify-center rounded-lg text-sm font-bold text-amber-300 hover:bg-amber-500/20"
                        >
                          −
                        </button>
                        <span className="min-w-[18px] text-center text-xs font-extrabold text-white">
                          {it.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => addToCart({ _id: it.menuItemId, name: it.name, price: it.price })}
                          className="flex h-6 w-6 items-center justify-center rounded-lg text-sm font-bold text-amber-300 hover:bg-amber-500/20"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}

                  {cartItems.length === 0 && (
                    <div className="py-6 text-center text-xs text-stone-400">
                      Your cart is empty. Close to browse categories.
                    </div>
                  )}
                </div>
              </div>

              {/* Delivery vs Pickup Toggle */}
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-stone-400">
                  Order Type
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-stone-800 bg-[#120f0d] p-1">
                  {restaurant.deliveryEnabled !== false && (
                    <button
                      type="button"
                      onClick={() => setOrderType('Delivery')}
                      className={`rounded-xl py-2.5 text-xs font-extrabold transition ${
                        orderType === 'Delivery'
                          ? 'bg-amber-400 text-[#17110b] shadow-sm'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      🛵 Home Delivery
                    </button>
                  )}

                  {restaurant.pickupEnabled !== false && (
                    <button
                      type="button"
                      onClick={() => setOrderType('Pickup')}
                      className={`rounded-xl py-2.5 text-xs font-extrabold transition ${
                        orderType === 'Pickup'
                          ? 'bg-amber-400 text-[#17110b] shadow-sm'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      🥡 Self Pickup
                    </button>
                  )}
                </div>
              </div>

              {/* Customer Inputs */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-300">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter full name"
                    className="w-full rounded-xl border border-stone-700 bg-[#120f0d] px-3.5 py-2.5 text-sm text-white placeholder-stone-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-300">
                    WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. 919876543210"
                    className="w-full rounded-xl border border-stone-700 bg-[#120f0d] px-3.5 py-2.5 text-sm text-white placeholder-stone-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              {orderType === 'Delivery' && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-300">
                    Delivery Address *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House / Flat No, Street, Landmark..."
                    className="w-full rounded-xl border border-stone-700 bg-[#120f0d] px-3.5 py-2.5 text-sm text-white placeholder-stone-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              )}

              {/* Cash on Delivery / Pay at Pickup Badge */}
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-stone-400">
                  Payment Method
                </label>
                <div className="flex items-center justify-between rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-lg ring-1 ring-emerald-400/30">
                      💵
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-emerald-300">
                        {orderType === 'Delivery' ? 'Cash on Delivery' : 'Pay at Pickup'}
                      </div>
                      <div className="text-[11px] font-medium text-emerald-200/75">
                        Pay directly when your order arrives
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#091a10]">
                    Selected
                  </span>
                </div>
              </div>

              {/* Bill Summary */}
              <div className="space-y-1.5 rounded-2xl border border-stone-800 bg-[#120f0d] p-4 text-sm">
                <div className="flex justify-between text-stone-400">
                  <span>Item Total</span>
                  <span>{currency}{subtotal.toLocaleString()}</span>
                </div>
                {orderType === 'Delivery' && (
                  <div className="flex justify-between text-stone-400">
                    <span>Delivery Fee</span>
                    <span>{deliveryFee > 0 ? `${currency}${deliveryFee}` : 'FREE'}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-stone-800 pt-2 text-base font-extrabold text-white">
                  <span>Total Payable</span>
                  <span className="text-amber-400">{currency}{grandTotal.toLocaleString()}</span>
                </div>
              </div>

              {/* Confirm Order CTA */}
              <button
                type="submit"
                disabled={submitting || cartItems.length === 0 || !isOpen}
                className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 py-3.5 text-sm font-extrabold text-[#17110b] shadow-lg shadow-amber-500/20 transition hover:from-amber-300 hover:to-amber-400 disabled:cursor-not-allowed disabled:bg-stone-700 disabled:text-stone-400 active:scale-[0.99]"
              >
                {submitting
                  ? 'Confirming Order...'
                  : `Confirm Order • ${currency}${grandTotal.toLocaleString()}`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderPage;
