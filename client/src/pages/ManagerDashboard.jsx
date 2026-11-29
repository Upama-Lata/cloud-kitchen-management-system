import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  UtensilsCrossed,
  Boxes,
  ClipboardList,
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  AlertTriangle,
  Plus,
  Edit3,
  Trash2,
  Download,
  Printer,
  PackagePlus,
  Layers,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api from '../api/axios';
import { useToast } from '../context/ToastContext';
import { CURATED_FOOD_IMAGES } from '../data/foodImages';
import DashboardLayout from '../components/layout/DashboardLayout';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import FoodImage from '../components/common/FoodImage';
import Modal from '../components/common/Modal';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ReceiptModal from '../components/shared/ReceiptModal';

const PIE_COLORS = ['#f95d32', '#0ea5e9', '#10b981', '#f59e0b', '#6366f1', '#f43f5e'];

export default function ManagerDashboard() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('analytics');
  const [loading, setLoading] = useState(true);

  const [analytics, setAnalytics] = useState(null);
  const [brands, setBrands] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [orders, setOrders] = useState([]);

  // Date & Brand filters for analytics
  const [filters, setFilters] = useState({ startDate: '', endDate: '', brandId: 'all' });

  // Modals
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [brandForm, setBrandForm] = useState({ name: '', cuisine: '', description: '' });

  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenuId, setEditingMenuId] = useState(null);
  const [menuForm, setMenuForm] = useState({
    brandId: '',
    name: '',
    description: '',
    category: '🍲 Biryani',
    price: '',
    imageUrl: CURATED_FOOD_IMAGES[0].url,
    prepTimeMinutes: 15,
    isVeg: true,
    isAvailable: true,
    recipeIngredients: [],
  });

  const [ingModalOpen, setIngModalOpen] = useState(false);
  const [ingForm, setIngForm] = useState({
    name: '',
    sku: '',
    category: 'Pantry',
    currentStock: 10,
    unit: 'kg',
    minThreshold: 5,
    costPerUnit: 100,
  });

  const [restockTarget, setRestockTarget] = useState(null);
  const [restockQty, setRestockQty] = useState('10');
  const [restockNotes, setRestockNotes] = useState('Vendor restock batch');
  const [saving, setSaving] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState(null);

  const fetchAll = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);
      if (filters.brandId && filters.brandId !== 'all') params.append('brandId', filters.brandId);

      const [analyticsRes, brandsRes, menuRes, invRes, txRes, ordersRes] = await Promise.all([
        api.get(`/analytics?${params.toString()}`),
        api.get('/brands?includeInactive=true'),
        api.get('/menu?includeUnavailable=true'),
        api.get('/inventory'),
        api.get('/inventory/transactions'),
        api.get('/orders'),
      ]);

      setAnalytics(analyticsRes.data);
      setBrands(brandsRes.data.brands || []);
      setMenuItems(menuRes.data.items || []);
      setIngredients(invRes.data.ingredients || []);
      setTransactions(txRes.data.transactions || []);
      setOrders(ordersRes.data.orders || []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load manager data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const lowStockItems = ingredients.filter((i) => i.isLowStock);

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);
      if (filters.brandId && filters.brandId !== 'all') params.append('brandId', filters.brandId);

      const response = await api.get(`/analytics/export-csv?${params.toString()}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `ckms-report-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('CSV report downloaded.', 'success');
    } catch {
      showToast('Failed to export CSV report.', 'error');
    }
  };

  const handleCreateBrand = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/brands', brandForm);
      showToast('Virtual brand created!', 'success');
      setBrandModalOpen(false);
      setBrandForm({ name: '', cuisine: '', description: '' });
      await fetchAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create brand.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openAddMenuModal = () => {
    setEditingMenuId(null);
    setMenuForm({
      brandId: brands[0]?._id || '',
      name: '',
      description: '',
      category: '🍲 Biryani',
      price: '',
      imageUrl: CURATED_FOOD_IMAGES[0].url,
      prepTimeMinutes: 15,
      isVeg: true,
      isAvailable: true,
      recipeIngredients: ingredients[0]
        ? [{ ingredientId: ingredients[0]._id, quantityRequired: 0.2 }]
        : [],
    });
    setMenuModalOpen(true);
  };

  const openEditMenuModal = (item) => {
    setEditingMenuId(item._id);
    setMenuForm({
      brandId: item.brand?._id || item.brandId?._id || item.brandId,
      name: item.name,
      description: item.description || '',
      category: item.category,
      price: item.price,
      imageUrl: item.imageUrl,
      prepTimeMinutes: item.prepTimeMinutes,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      recipeIngredients: (item.recipeIngredients || []).map((r) => ({
        ingredientId: r.ingredientId?._id || r.ingredientId,
        quantityRequired: r.quantityRequired,
      })),
    });
    setMenuModalOpen(true);
  };

  const handleSaveMenuItem = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...menuForm,
        price: Number(menuForm.price),
        prepTimeMinutes: Number(menuForm.prepTimeMinutes),
        recipeIngredients: menuForm.recipeIngredients
          .filter((r) => r.ingredientId && Number(r.quantityRequired) > 0)
          .map((r) => ({
            ingredientId: r.ingredientId,
            quantityRequired: Number(r.quantityRequired),
          })),
      };
      if (editingMenuId) {
        await api.put(`/menu/${editingMenuId}`, payload);
        showToast('Menu item updated.', 'success');
      } else {
        await api.post('/menu', payload);
        showToast('Menu item added.', 'success');
      }
      setMenuModalOpen(false);
      await fetchAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save menu item.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMenuItem = async (item) => {
    if (!window.confirm(`Delete "${item.name}" from menu?`)) return;
    try {
      await api.delete(`/menu/${item._id}`);
      showToast('Menu item deleted.', 'info');
      await fetchAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete item.', 'error');
    }
  };

  const handleCreateIngredient = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/inventory', ingForm);
      showToast('Ingredient added to inventory.', 'success');
      setIngModalOpen(false);
      setIngForm({
        name: '',
        sku: '',
        category: 'Pantry',
        currentStock: 10,
        unit: 'kg',
        minThreshold: 5,
        costPerUnit: 100,
      });
      await fetchAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to add ingredient.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRestock = async (e) => {
    e.preventDefault();
    if (!restockTarget) return;
    setSaving(true);
    try {
      await api.post(`/inventory/${restockTarget._id}/restock`, {
        quantity: Number(restockQty),
        notes: restockNotes,
      });
      showToast(`Restocked ${restockTarget.name}`, 'success');
      setRestockTarget(null);
      await fetchAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Restock failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelOrder = async (order) => {
    if (!window.confirm(`Cancel order ${order.orderNumber} and refund/restore stock if eligible?`)) return;
    try {
      const { data } = await api.post(`/orders/${order._id}/cancel`, {
        reason: 'Cancelled by Kitchen Manager',
      });
      showToast(data.message, 'info');
      await fetchAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to cancel order.', 'error');
    }
  };

  const navItems = [
    { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { id: 'menu', label: 'Brands & Menu', icon: UtensilsCrossed },
    {
      id: 'inventory',
      label: 'Inventory & Recipes',
      icon: Boxes,
      badge: lowStockItems.length,
      badgeAlert: lowStockItems.length > 0,
    },
    { id: 'orders', label: 'All Orders', icon: ClipboardList },
  ];

  return (
    <DashboardLayout
      title="Kitchen Manager Console"
      subtitle="Multi-brand menus, recipe stock automation, and live revenue analytics"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={fetchAll}
    >
      {loading ? (
        <LoadingSpinner label="Loading manager workspace..." />
      ) : (
        <div className="space-y-6">
          {/* Global Red Low Stock Alert Banner */}
          {lowStockItems.length > 0 && (
            <div className="no-print bg-rose-50 border border-rose-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-rose-900">
                    Low Stock Alert: {lowStockItems.length} ingredient(s) at or below minimum threshold
                  </p>
                  <p className="text-xs text-rose-700 mt-0.5">
                    {lowStockItems
                      .map((i) => `${i.name} (${i.currentStock} / ${i.minThreshold} ${i.unit})`)
                      .join(' · ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('inventory')}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0"
              >
                Restock Inventory
              </button>
            </div>
          )}

          {/* TAB 1: ANALYTICS & REPORTS */}
          {activeTab === 'analytics' && analytics && (
            <div className="space-y-6 print-full">
              {/* Filter Bar */}
              <div className="no-print bg-white rounded-2xl border border-slate-200/80 p-4 shadow-soft flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      From Date
                    </label>
                    <input
                      type="date"
                      value={filters.startDate}
                      onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      To Date
                    </label>
                    <input
                      type="date"
                      value={filters.endDate}
                      onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Virtual Brand
                    </label>
                    <select
                      value={filters.brandId}
                      onChange={(e) => setFilters({ ...filters, brandId: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="all">All Brands</option>
                      {brands.map((b) => (
                        <option key={b._id} value={b._id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {(filters.startDate || filters.endDate || filters.brandId !== 'all') && (
                    <button
                      type="button"
                      onClick={() => setFilters({ startDate: '', endDate: '', brandId: 'all' })}
                      className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Report</span>
                  </button>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <StatCard
                  title="Total Revenue"
                  value={`₹${analytics.summary.totalRevenue.toLocaleString()}`}
                  subtitle="Calculated from paid MongoDB orders"
                  icon={IndianRupee}
                  accent="orange"
                />
                <StatCard
                  title="Total Paid Orders"
                  value={analytics.summary.totalOrders}
                  subtitle="Active & completed kitchen orders"
                  icon={ShoppingBag}
                  accent="emerald"
                />
                <StatCard
                  title="Average Order Value"
                  value={`₹${analytics.summary.averageOrderValue}`}
                  subtitle="Per multi-brand basket"
                  icon={TrendingUp}
                  accent="sky"
                />
                <StatCard
                  title="Low-Stock Alerts"
                  value={analytics.summary.lowStockCount}
                  subtitle={
                    analytics.summary.lowStockCount > 0
                      ? 'Action needed: below threshold'
                      : 'All ingredients healthy'
                  }
                  icon={AlertTriangle}
                  accent={analytics.summary.lowStockCount > 0 ? 'rose' : 'emerald'}
                  alert={analytics.summary.lowStockCount > 0}
                />
              </div>

              {/* Charts Row 1 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft">
                  <h3 className="text-[19px] font-semibold text-slate-900 mb-1">
                    Brand-wise Revenue
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Item-level revenue distribution across virtual kitchen brands
                  </p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.brandWiseRevenue}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="brandName" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip formatter={(val) => `₹${val}`} />
                        <Bar dataKey="revenue" fill="#f95d32" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft">
                  <h3 className="text-[19px] font-semibold text-slate-900 mb-1">
                    Daily Revenue Trend
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Historical revenue performance by day
                  </p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.dailyRevenueTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip formatter={(val) => `₹${val}`} />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#e64219"
                          fill="#ffe8e0"
                          strokeWidth={2.5}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Charts Row 2: Top Selling Items & Order Status Distribution */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft">
                  <h3 className="text-[19px] font-semibold text-slate-900 mb-4">
                    Top Selling Menu Items
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-xs uppercase text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="text-left py-2.5 font-semibold">Dish</th>
                          <th className="text-left py-2.5 font-semibold">Brand</th>
                          <th className="text-right py-2.5 font-semibold">Sold</th>
                          <th className="text-right py-2.5 font-semibold">Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {analytics.topSellingItems.map((item, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 font-medium text-slate-900">{item.name}</td>
                            <td className="py-2.5 text-slate-500">{item.brandName}</td>
                            <td className="py-2.5 text-right font-semibold">{item.quantitySold}</td>
                            <td className="py-2.5 text-right font-semibold text-brand-600">
                              ₹{item.revenue}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft">
                  <h3 className="text-[19px] font-semibold text-slate-900 mb-1">
                    Order Status Distribution
                  </h3>
                  <p className="text-xs text-slate-500 mb-2">
                    Breakdown across all orders in selected range
                  </p>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.orderStatusDistribution}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={80}
                          paddingAngle={3}
                        >
                          {analytics.orderStatusDistribution.map((_entry, index) => (
                            <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {analytics.orderStatusDistribution.map((s, idx) => (
                      <span
                        key={s.status}
                        className="inline-flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                        />
                        {s.label}: <strong>{s.count}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BRANDS & MENU MANAGEMENT */}
          {activeTab === 'menu' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[20px] font-semibold text-slate-900">
                    Virtual Kitchen Brands ({brands.length})
                  </h2>
                  <p className="text-sm text-slate-500">
                    Operate multiple storefronts from one centralized kitchen
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setBrandModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700"
                  >
                    <Layers className="w-4 h-4" />
                    <span>Add Brand</span>
                  </button>
                  <button
                    type="button"
                    onClick={openAddMenuModal}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Menu Item</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {brands.map((brand) => (
                  <div
                    key={brand._id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-soft flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                        {brand.cuisine}
                      </span>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">{brand.name}</h3>
                      <p className="text-xs text-slate-500 mt-1">{brand.description}</p>
                    </div>
                    <StatusBadge
                      status={brand.isActive ? 'healthy' : 'cancelled'}
                      customLabel={brand.isActive ? 'Active' : 'Paused'}
                    />
                  </div>
                ))}
              </div>

              {/* Menu Items Table */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100">
                  <h3 className="text-[19px] font-semibold text-slate-900">
                    Menu Catalog & Recipe Links ({menuItems.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="text-left px-5 py-3 font-semibold">Dish</th>
                        <th className="text-left px-4 py-3 font-semibold">Brand</th>
                        <th className="text-left px-4 py-3 font-semibold">Price / Prep</th>
                        <th className="text-left px-4 py-3 font-semibold">Recipe & Stock</th>
                        <th className="text-right px-5 py-3 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {menuItems.map((item) => (
                        <tr key={item._id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-12 h-12 rounded-xl object-cover shrink-0"
                              />
                              <div>
                                <p className="font-semibold text-slate-900">{item.name}</p>
                                <p className="text-xs text-slate-500">
                                  {item.category} · {item.isVeg ? 'Veg' : 'Non-Veg'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{item.brand?.name}</td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">₹{item.price}</p>
                            <p className="text-xs text-slate-500">{item.prepTimeMinutes} mins</p>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge
                              status={item.inStock ? 'healthy' : 'low_stock'}
                              customLabel={
                                item.inStock
                                  ? `Ready (${item.maxServings} servings)`
                                  : 'Unavailable / Low Stock'
                              }
                            />
                          </td>
                          <td className="px-5 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditMenuModal(item)}
                                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                                title="Edit item"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMenuItem(item)}
                                className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                                title="Delete item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INVENTORY & RECIPES */}
          {activeTab === 'inventory' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[20px] font-semibold text-slate-900">
                    Ingredient Inventory ({ingredients.length})
                  </h2>
                  <p className="text-sm text-slate-500">
                    Ingredients auto-deduct when paid orders enter preparation
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIngModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Ingredient</span>
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="text-left px-5 py-3 font-semibold">Ingredient / SKU</th>
                        <th className="text-left px-4 py-3 font-semibold">Category</th>
                        <th className="text-right px-4 py-3 font-semibold">Current Stock</th>
                        <th className="text-right px-4 py-3 font-semibold">Min Threshold</th>
                        <th className="text-left px-4 py-3 font-semibold">Status</th>
                        <th className="text-right px-5 py-3 font-semibold">Restock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ingredients.map((ing) => (
                        <tr
                          key={ing._id}
                          className={ing.isLowStock ? 'bg-rose-50/40' : 'hover:bg-slate-50/60'}
                        >
                          <td className="px-5 py-3">
                            <p className="font-semibold text-slate-900">{ing.name}</p>
                            <p className="text-xs font-mono text-slate-500">{ing.sku}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{ing.category}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-900">
                            {ing.currentStock} {ing.unit}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-500">
                            {ing.minThreshold} {ing.unit}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={ing.isLowStock ? 'low_stock' : 'healthy'} />
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setRestockTarget(ing);
                                setRestockQty('10');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold"
                            >
                              <PackagePlus className="w-3.5 h-3.5" />
                              <span>Restock</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Inventory Transactions */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100">
                  <h3 className="text-[19px] font-semibold text-slate-900">
                    Recent Stock Movements
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="text-left px-5 py-3 font-semibold">Ingredient</th>
                        <th className="text-left px-4 py-3 font-semibold">Type</th>
                        <th className="text-right px-4 py-3 font-semibold">Delta</th>
                        <th className="text-right px-4 py-3 font-semibold">New Stock</th>
                        <th className="text-left px-5 py-3 font-semibold">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.slice(0, 20).map((tx) => (
                        <tr key={tx._id}>
                          <td className="px-5 py-2.5 font-medium text-slate-900">
                            {tx.ingredientId?.name || 'Ingredient'}
                          </td>
                          <td className="px-4 py-2.5 text-xs uppercase font-semibold text-slate-600">
                            {tx.type.replace(/_/g, ' ')}
                          </td>
                          <td
                            className={`px-4 py-2.5 text-right font-bold ${
                              tx.quantityChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {tx.quantityChange >= 0 ? `+${tx.quantityChange}` : tx.quantityChange}{' '}
                            {tx.ingredientId?.unit}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-700">
                            {tx.newStock} {tx.ingredientId?.unit}
                          </td>
                          <td className="px-5 py-2.5 text-xs text-slate-500">{tx.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ALL ORDERS */}
          {activeTab === 'orders' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h2 className="text-[19px] font-semibold text-slate-900">
                  All Cloud Kitchen Orders ({orders.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold">Order</th>
                      <th className="text-left px-4 py-3 font-semibold">Customer</th>
                      <th className="text-right px-4 py-3 font-semibold">Total</th>
                      <th className="text-left px-4 py-3 font-semibold">Status</th>
                      <th className="text-left px-4 py-3 font-semibold">Inventory</th>
                      <th className="text-right px-5 py-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((order) => (
                      <tr key={order._id}>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-slate-900">{order.orderNumber}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(order.createdAt).toLocaleString()}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{order.customerName}</td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          ₹{order.billing?.grandTotal}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <StatusBadge status={order.orderStatus} />
                            <StatusBadge status={order.paymentStatus} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {order.inventoryRestored
                            ? 'Restored'
                            : order.inventoryDeducted
                            ? 'Deducted'
                            : 'Pending Prep'}
                        </td>
                        <td className="px-5 py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(order)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                          >
                            Receipt
                          </button>
                          {['pending_payment', 'order_placed', 'preparing'].includes(
                            order.orderStatus
                          ) && (
                            <button
                              type="button"
                              onClick={() => handleCancelOrder(order)}
                              className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Brand Modal */}
      <Modal
        open={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        title="Add Virtual Kitchen Brand"
      >
        <form onSubmit={handleCreateBrand} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Brand Name</label>
            <input
              required
              value={brandForm.name}
              onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })}
              placeholder="e.g., Tandoor Trail Express"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Cuisine</label>
            <input
              required
              value={brandForm.cuisine}
              onChange={(e) => setBrandForm({ ...brandForm, cuisine: e.target.value })}
              placeholder="e.g., North Indian & Kebabs"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={brandForm.description}
              onChange={(e) => setBrandForm({ ...brandForm, description: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Create Brand</span>
          </button>
        </form>
      </Modal>

      {/* Add/Edit Menu Item Modal (with Curated Unsplash Dropdown + URL + Recipe Mapper) */}
      <Modal
        open={menuModalOpen}
        onClose={() => setMenuModalOpen(false)}
        title={editingMenuId ? 'Edit Menu Item & Recipe' : 'Add Menu Item & Recipe'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveMenuItem} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Virtual Brand</label>
              <select
                required
                value={menuForm.brandId}
                onChange={(e) => setMenuForm({ ...menuForm, brandId: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {brands.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Dish Name</label>
              <input
                required
                value={menuForm.name}
                onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
              <input
                required
                value={menuForm.category}
                onChange={(e) => setMenuForm({ ...menuForm, category: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Price (₹)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={menuForm.price}
                  onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Prep (min)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={menuForm.prepTimeMinutes}
                  onChange={(e) => setMenuForm({ ...menuForm, prepTimeMinutes: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={menuForm.description}
              onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          {/* Curated Unsplash Dropdown + Custom Image URL Field */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center gap-4">
              <FoodImage
                src={menuForm.imageUrl}
                alt="Preview"
                className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200"
              />
              <div className="flex-1 space-y-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Select Curated Food Image (Unsplash)
                  </label>
                  <select
                    value={
                      CURATED_FOOD_IMAGES.some((img) => img.url === menuForm.imageUrl)
                        ? menuForm.imageUrl
                        : ''
                    }
                    onChange={(e) => {
                      if (e.target.value) setMenuForm({ ...menuForm, imageUrl: e.target.value });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">-- Choose curated photo or paste custom URL below --</option>
                    {CURATED_FOOD_IMAGES.map((img) => (
                      <option key={img.url} value={img.url}>
                        {img.label} ({img.category})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Or Optional Image URL
                  </label>
                  <input
                    type="url"
                    required
                    value={menuForm.imageUrl}
                    onChange={(e) => setMenuForm({ ...menuForm, imageUrl: e.target.value })}
                    placeholder="https://images.unsplash.com/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={menuForm.isVeg}
                onChange={(e) => setMenuForm({ ...menuForm, isVeg: e.target.checked })}
                className="rounded border-slate-300 text-brand-500"
              />
              <span>Vegetarian</span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={menuForm.isAvailable}
                onChange={(e) => setMenuForm({ ...menuForm, isAvailable: e.target.checked })}
                className="rounded border-slate-300 text-brand-500"
              />
              <span>Available on Menu</span>
            </label>
          </div>

          {/* Recipe Mapping */}
          <div className="space-y-2 border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-800">
                Recipe Ingredient Mapping (auto-deducted on prep)
              </label>
              <button
                type="button"
                onClick={() =>
                  setMenuForm({
                    ...menuForm,
                    recipeIngredients: [
                      ...menuForm.recipeIngredients,
                      { ingredientId: ingredients[0]?._id || '', quantityRequired: 0.1 },
                    ],
                  })
                }
                className="text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                + Add Ingredient
              </button>
            </div>
            {menuForm.recipeIngredients.map((entry, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={entry.ingredientId}
                  onChange={(e) => {
                    const next = [...menuForm.recipeIngredients];
                    next[idx].ingredientId = e.target.value;
                    setMenuForm({ ...menuForm, recipeIngredients: next });
                  }}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                >
                  {ingredients.map((ing) => (
                    <option key={ing._id} value={ing._id}>
                      {ing.name} ({ing.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={entry.quantityRequired}
                  onChange={(e) => {
                    const next = [...menuForm.recipeIngredients];
                    next[idx].quantityRequired = e.target.value;
                    setMenuForm({ ...menuForm, recipeIngredients: next });
                  }}
                  className="w-24 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = menuForm.recipeIngredients.filter((_, i) => i !== idx);
                    setMenuForm({ ...menuForm, recipeIngredients: next });
                  }}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{editingMenuId ? 'Save Changes' : 'Create Menu Item'}</span>
          </button>
        </form>
      </Modal>

      {/* Add Ingredient Modal */}
      <Modal
        open={ingModalOpen}
        onClose={() => setIngModalOpen(false)}
        title="Add New Ingredient"
      >
        <form onSubmit={handleCreateIngredient} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
              <input
                required
                value={ingForm.name}
                onChange={(e) => setIngForm({ ...ingForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">SKU</label>
              <input
                required
                value={ingForm.sku}
                onChange={(e) => setIngForm({ ...ingForm, sku: e.target.value })}
                placeholder="ING-NEW-01"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Initial Stock</label>
              <input
                type="number"
                step="0.1"
                required
                value={ingForm.currentStock}
                onChange={(e) => setIngForm({ ...ingForm, currentStock: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Unit</label>
              <select
                value={ingForm.unit}
                onChange={(e) => setIngForm({ ...ingForm, unit: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {['kg', 'g', 'L', 'ml', 'pcs', 'packs'].map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Min Threshold</label>
              <input
                type="number"
                step="0.1"
                required
                value={ingForm.minThreshold}
                onChange={(e) => setIngForm({ ...ingForm, minThreshold: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
              <input
                value={ingForm.category}
                onChange={(e) => setIngForm({ ...ingForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm"
          >
            Save Ingredient
          </button>
        </form>
      </Modal>

      {/* Restock Modal */}
      <Modal
        open={Boolean(restockTarget)}
        onClose={() => setRestockTarget(null)}
        title={`Restock ${restockTarget?.name || ''}`}
        subtitle={`Current Stock: ${restockTarget?.currentStock} ${restockTarget?.unit}`}
      >
        <form onSubmit={handleRestock} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Quantity to Add ({restockTarget?.unit})
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              required
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={restockNotes}
              onChange={(e) => setRestockNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
          >
            Confirm Restock
          </button>
        </form>
      </Modal>

      <ReceiptModal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        order={receiptOrder}
      />
    </DashboardLayout>
  );
}
