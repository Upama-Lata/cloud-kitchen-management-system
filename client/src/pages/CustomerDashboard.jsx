const getFoodIcon = (name) => {
  const s = String(name || "").toLowerCase();
  if (s.includes("fries") || s.includes("shake")) return "🍟 ";
  if (s.includes("biryani")) return "🍲 ";
  if (s.includes("kebab")) return "🍢 ";
  if (s.includes("noodle")) return "🍜 ";
  if (s.includes("dim")) return "🥟 ";
  if (s.includes("burger")) return "🍔 ";
  return "🍛 ";
};
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  ShoppingBag,
  Clock,
  Plus,
  History,
  Utensils,
  MapPin,
  Receipt,
  XCircle,
  CreditCard,
  Leaf,
  AlertCircle,
} from 'lucide-react';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import FoodImage from '../components/common/FoodImage';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import CartDrawer from '../components/customer/CartDrawer';
import PaymentGatewayModal from '../components/customer/PaymentGatewayModal';
import OrderTrackingModal from '../components/customer/OrderTrackingModal';
import ReceiptModal from '../components/shared/ReceiptModal';

export default function CustomerDashboard() {
  const { addItem, clearCart, specialInstructions, billing, items: cartItems } = useCart();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('menu');
  const [brands, setBrands] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedBrand, setSelectedBrand] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [vegOnly, setVegOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [cartOpen, setCartOpen] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [customizingItem, setCustomizingItem] = useState(null);
  const [customQty, setCustomQty] = useState(1);
  const [customNotes, setCustomNotes] = useState('');

  const [paymentOrder, setPaymentOrder] = useState(null);
  const [trackingOrder, setTrackingOrder] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const [brandsRes, menuRes, ordersRes] = await Promise.all([
        api.get('/brands'),
        api.get('/menu'),
        api.get('/orders'),
      ]);
      setBrands(brandsRes.data.brands || []);
      setMenuItems(menuRes.data.items || []);
      setOrders(ordersRes.data.orders || []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load kitchen data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Poll order status periodically when on Orders tab
  useEffect(() => {
    if (activeTab !== 'orders') return undefined;
    const interval = setInterval(async () => {
      try {
        const { data } = await api.get('/orders');
        setOrders(data.orders || []);
      } catch {
        // Ignore transient polling error
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [activeTab]);

  const categories = useMemo(() => {
    const set = new Set(menuItems.map((i) => i.category));
    return ['all', ...set];
  }, [menuItems]);

  const filteredMenu = useMemo(() => {
    return menuItems.filter((item) => {
      if (selectedBrand !== 'all' && String(item.brand?._id || item.brandId?._id) !== selectedBrand) {
        return false;
      }
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (vegOnly && !item.isVeg) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchDesc = (item.description || '').toLowerCase().includes(q);
        const matchBrand = (item.brand?.name || '').toLowerCase().includes(q);
        return matchName || matchDesc || matchBrand;
      }
      return true;
    });
  }, [menuItems, selectedBrand, selectedCategory, vegOnly, searchQuery]);

  const activeOrders = useMemo(
    () =>
      orders.filter((o) =>
        ['order_placed', 'preparing', 'ready_for_pickup', 'out_for_delivery'].includes(
          o.orderStatus
        )
      ),
    [orders]
  );

  const handleOpenCustomize = (item) => {
    setCustomizingItem(item);
    setCustomQty(1);
    setCustomNotes('');
  };

  const handleConfirmAdd = () => {
    if (!customizingItem) return;
    addItem(customizingItem, customQty, customNotes.trim());
    showToast(`Added ${customQty} × ${customizingItem.name} to cart`, 'success');
    setCustomizingItem(null);
  };

  const handleCheckout = async (deliveryAddress) => {
    setSubmittingOrder(true);
    try {
      const idempotencyKey = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const { data } = await api.post('/orders', {
        items: cartItems.map((i) => ({
          menuItemId: i.menuItemId,
          quantity: i.quantity,
          customization: i.customization,
        })),
        specialInstructions,
        deliveryAddress,
        idempotencyKey,
      });

      clearCart();
      setCartOpen(false);
      setPaymentOrder(data.order);
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to place order.', 'error');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handlePaymentComplete = async (result) => {
    await fetchData();
    if (result?.payment?.status === 'success') {
      const fullOrder = { ...result.order, payment: result.payment, delivery: result.delivery };
      setPaymentOrder(null);
      setReceiptOrder(fullOrder);
      setActiveTab('orders');
    } else if (result?.status === 'cancelled') {
      setPaymentOrder(null);
    }
  };

  const handleCancelOrder = async (order) => {
    if (!window.confirm(`Cancel order ${order.orderNumber}?`)) return;
    try {
      const { data } = await api.post(`/orders/${order._id}/cancel`, {
        reason: 'Cancelled by customer',
      });
      showToast(data.message, 'info');
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not cancel order.', 'error');
    }
  };

  const navItems = [
    { id: 'menu', label: 'Browse Menu', icon: Utensils },
    { id: 'orders', label: 'My Orders & Tracking', icon: History, badge: activeOrders.length },
  ];

  return (
    <DashboardLayout
      title="✨ Order Fresh From Our Kitchens"
      subtitle="Combine dishes across multiple virtual brands in a single delivery"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={fetchData}
      headerActions={
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Cart ({billing.totalCount})</span>
          {billing.grandTotal > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-xs">
              ₹{billing.grandTotal}
            </span>
          )}
        </button>
      }
    >
      {loading ? (
        <LoadingSpinner label="Loading multi-brand menu..." />
      ) : activeTab === 'menu' ? (
        <div className="space-y-6">
          {/* Active Order Live Banner */}
          {activeOrders.length > 0 && (
            <div className="bg-white border border-brand-200 rounded-2xl p-4 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Active Order {activeOrders[0].orderNumber} is currently{' '}
                    <span className="text-brand-600">
                      {activeOrders[0].orderStatus.replace(/_/g, ' ')}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Estimated delivery: {activeOrders[0].delivery?.estimatedMinutes ?? activeOrders[0].estimatedDeliveryMinutes} mins (Demo ETA)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrackingOrder(activeOrders[0])}
                className="px-4 py-2 rounded-xl bg-brand-50 text-brand-700 hover:bg-brand-100 text-sm font-semibold transition-colors shrink-0"
              >
                Track Live Order
              </button>
            </div>
          )}

          {/* Brand Selector Pills & Search */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft space-y-4">
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search biryani, noodles, burgers, or brand..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setVegOnly((v) => !v)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
                    vegOnly
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Leaf className="w-4 h-4" />
                  <span>Veg Only</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedBrand('all')}
                className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition-all ${
                  selectedBrand === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                All Brands
              </button>
              {brands.map((brand) => (
                <button
                  key={brand._id}
                  type="button"
                  onClick={() => setSelectedBrand(brand._id)}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition-all ${
                    selectedBrand === brand._id
                      ? 'bg-brand-500 text-white border-brand-500 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-brand-300'
                  }`}
                >
                  {brand.name}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    selectedCategory === cat
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'all' ? '🍽️ All Categories' : `${getFoodIcon(cat)}${cat}`}
                </button>
              ))}
            </div>
          </div>

          {/* Menu Grid */}
          {filteredMenu.length === 0 ? (
            <EmptyState
              icon={Utensils}
              title="No matching dishes found"
              description="Try clearing your search filter or switching virtual brands."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMenu.map((item) => {
                const outOfStock = !item.inStock;
                return (
                  <div
                    key={item._id}
                    className={`bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-soft flex flex-col transition-all hover:shadow-card ${
                      outOfStock ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="relative h-48 overflow-hidden bg-slate-100">
                      <FoodImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span className="px-2.5 py-1 rounded-lg bg-white/95 backdrop-blur-sm text-xs font-semibold text-slate-800 shadow-sm">
                          {item.brand?.name}
                        </span>
                      </div>
                      <div className="absolute top-3 right-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/95 text-xs font-semibold shadow-sm ${
                            item.isVeg ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              item.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}
                          />
                          {item.isVeg ? 'Veg' : 'Non-Veg'}
                        </span>
                      </div>
                      {outOfStock && (
                        <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center p-4">
                          <span className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold shadow">
                            Out of Stock (Ingredients Low)
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-900 leading-snug">
                            {item.name}
                          </h3>
                          <span className="text-base font-bold text-brand-600 shrink-0">
                            ₹{item.price}
                          </span>
                        </div>
                        <p className="text-sm text-slate-500 mt-1.5 line-clamp-2">
                          {item.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {item.prepTimeMinutes}m
                          </span>
                          {!outOfStock && item.maxServings <= 8 && (
                            <span className="text-amber-600 font-semibold">
                              · {item.maxServings} left
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => handleOpenCustomize(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold transition-colors disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Order History & Tracking Tab */
        <div className="space-y-4">
          {orders.length === 0 ? (
            <EmptyState
              icon={History}
              title="No orders yet"
              description="Browse our virtual kitchen brands and place your first order."
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('menu')}
                  className="px-4 py-2 rounded-xl bg-brand-500 text-white text-sm font-semibold"
                >
                  Explore Menu
                </button>
              }
            />
          ) : (
            orders.map((order) => {
              const canCancel = ['pending_payment', 'order_placed', 'preparing'].includes(
                order.orderStatus
              );
              const needsPayment =
                order.paymentStatus === 'pending' || order.paymentStatus === 'failed';

              return (
                <div
                  key={order._id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-base font-bold text-slate-900">
                          {order.orderNumber}
                        </h3>
                        <StatusBadge status={order.orderStatus} />
                        <StatusBadge status={order.paymentStatus} />
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Placed {new Date(order.createdAt).toLocaleString()} ·{' '}
                        {order.deliveryAddress}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-slate-900">
                        ₹{order.billing?.grandTotal}
                      </p>
                      <p className="text-xs text-slate-500">
                        {order.items.length} line item(s)
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {order.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-sm bg-slate-50 rounded-xl px-3.5 py-2"
                      >
                        <div>
                          <span className="font-medium text-slate-900">
                            {item.quantity} × {item.name}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {item.brandName}
                            {item.customization ? ` · ${item.customization}` : ''}
                          </span>
                        </div>
                        <span className="font-semibold text-slate-700">
                          ₹{item.price * item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.specialInstructions && (
                    <p className="text-xs text-slate-600 bg-amber-50/70 border border-amber-200/70 rounded-lg px-3 py-2">
                      <strong>Kitchen Note:</strong> {order.specialInstructions}
                    </p>
                  )}

                  {order.inventoryRestored && (
                    <div className="flex items-center gap-2 text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>Cancelled order ingredients were restored to kitchen inventory.</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                    {needsPayment && order.orderStatus !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => setPaymentOrder(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Complete Payment</span>
                      </button>
                    )}

                    {order.paymentStatus === 'paid' && (
                      <button
                        type="button"
                        onClick={() => setTrackingOrder(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Track Delivery</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setReceiptOrder(order)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>Receipt</span>
                    </button>

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Cancel Order</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Customize Dish Modal */}
      <Modal
        open={Boolean(customizingItem)}
        onClose={() => setCustomizingItem(null)}
        title={customizingItem?.name || ''}
        subtitle={customizingItem?.brand?.name}
      >
        {customizingItem && (
          <div className="space-y-4">
            <FoodImage
              src={customizingItem.imageUrl}
              alt={customizingItem.name}
              className="w-full h-44 object-cover rounded-xl"
            />
            <p className="text-sm text-slate-600">{customizingItem.description}</p>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Dish Customization (optional)
              </label>
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="e.g., Extra cheese, medium spice, no mayo"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-slate-700">Quantity</span>
                <div className="inline-flex items-center border border-slate-200 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setCustomQty((q) => Math.max(1, q - 1))}
                    className="px-3 py-1.5 text-slate-600 hover:text-brand-600 font-bold"
                  >
                    -
                  </button>
                  <span className="px-3 text-sm font-bold">{customQty}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomQty((q) => Math.min(customizingItem.maxServings || 10, q + 1))
                    }
                    className="px-3 py-1.5 text-slate-600 hover:text-brand-600 font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={handleConfirmAdd}
                className="px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold"
              >
                Add · ₹{customizingItem.price * customQty}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onCheckout={handleCheckout}
        submitting={submittingOrder}
      />

      <PaymentGatewayModal
        open={Boolean(paymentOrder)}
        onClose={() => setPaymentOrder(null)}
        order={paymentOrder}
        onPaymentComplete={handlePaymentComplete}
      />

      <OrderTrackingModal
        open={Boolean(trackingOrder)}
        onClose={() => setTrackingOrder(null)}
        initialOrder={trackingOrder}
      />

      <ReceiptModal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        order={receiptOrder}
      />
    </DashboardLayout>
  );
}
