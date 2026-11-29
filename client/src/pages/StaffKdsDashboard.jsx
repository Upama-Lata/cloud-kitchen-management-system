import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Flame,
  Clock,
  PackageCheck,
  Boxes,
  ArrowRight,
  AlertTriangle,
  MinusCircle,
  MessageSquareWarning,
} from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Modal from '../components/common/Modal';

function formatElapsed(startDate) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(startDate).getTime()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function StaffKdsDashboard() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('kds');
  const [orders, setOrders] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [, setTick] = useState(0);

  const [usageTarget, setUsageTarget] = useState(null);
  const [usageQty, setUsageQty] = useState('1');
  const [usageNotes, setUsageNotes] = useState('Kitchen prep station usage');
  const [submittingUsage, setSubmittingUsage] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [kdsRes, invRes] = await Promise.all([
        api.get('/kds/orders'),
        api.get('/inventory'),
      ]);
      setOrders(kdsRes.data.orders || []);
      setIngredients(invRes.data.ingredients || []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load KDS data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Poll KDS queue every 8 seconds + tick live prep timers every second
  useEffect(() => {
    const pollTimer = setInterval(fetchData, 8000);
    const clockTimer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => {
      clearInterval(pollTimer);
      clearInterval(clockTimer);
    };
  }, [fetchData]);

  const columns = useMemo(() => {
    return {
      order_placed: orders.filter((o) => o.orderStatus === 'order_placed'),
      preparing: orders.filter((o) => o.orderStatus === 'preparing'),
      ready_for_pickup: orders.filter((o) => o.orderStatus === 'ready_for_pickup'),
    };
  }, [orders]);

  const lowStockCount = ingredients.filter((i) => i.isLowStock).length;

  const handleAdvanceStatus = async (order, nextStatus) => {
    setUpdatingId(order._id);
    try {
      const { data } = await api.patch(`/kds/orders/${order._id}/status`, {
        status: nextStatus,
      });
      if (nextStatus === 'preparing') {
        showToast(
          `${order.orderNumber} entered preparation. ${
            data.inventoryDeductedCount || 0
          } recipe ingredient(s) auto-deducted.`,
          'success'
        );
      } else {
        showToast(`${order.orderNumber} marked Ready for Pickup!`, 'success');
      }
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update ticket status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleLogUsage = async (e) => {
    e.preventDefault();
    if (!usageTarget) return;
    setSubmittingUsage(true);
    try {
      await api.post(`/inventory/${usageTarget._id}/usage`, {
        quantity: Number(usageQty),
        notes: usageNotes,
      });
      showToast(`Logged usage of ${usageQty} ${usageTarget.unit} for ${usageTarget.name}.`, 'success');
      setUsageTarget(null);
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to log usage.', 'error');
    } finally {
      setSubmittingUsage(false);
    }
  };

  const navItems = [
    { id: 'kds', label: 'Kitchen Display (KDS)', icon: Flame, badge: orders.length },
    {
      id: 'usage',
      label: 'Log Ingredient Usage',
      icon: Boxes,
      badge: lowStockCount,
      badgeAlert: lowStockCount > 0,
    },
  ];

  const renderKanbanColumn = (title, colKey, icon, headerColor, nextStatus, btnLabel) => {
    const Icon = icon;
    const list = columns[colKey] || [];
    return (
      <div className="bg-slate-100/80 rounded-2xl border border-slate-200/90 flex flex-col min-h-[540px]">
        <div className={`px-4 py-3.5 rounded-t-2xl border-b border-slate-200 bg-white flex items-center justify-between`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${headerColor}`}>
              <Icon className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
            {list.length}
          </span>
        </div>

        <div className="p-3.5 space-y-3.5 flex-1 overflow-y-auto custom-scrollbar">
          {list.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-xs text-slate-400 font-medium">
              No tickets in {title}
            </div>
          ) : (
            list.map((order) => {
              const targetPrep = Math.max(
                ...order.items.map((i) => i.prepTimeMinutes || 15)
              );
              const timerStart =
                colKey === 'preparing' && order.prepStartedAt
                  ? order.prepStartedAt
                  : order.createdAt;
              const elapsedMins = Math.floor(
                (Date.now() - new Date(timerStart).getTime()) / 60000
              );
              const isOverdue = elapsedMins >= targetPrep;

              return (
                <div
                  key={order._id}
                  className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-sm font-bold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <p className="text-xs text-slate-500">{order.customerName}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold ${
                        isOverdue && colKey !== 'ready_for_pickup'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      {formatElapsed(timerStart)}
                    </span>
                  </div>

                  <div className="space-y-1.5 border-t border-b border-slate-100 py-2.5">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="text-sm">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {item.quantity} × {item.name}
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-brand-50 text-brand-700 shrink-0">
                            {item.brandName.split(' ')[0]}
                          </span>
                        </div>
                        {item.customization && (
                          <p className="text-xs text-amber-700 mt-0.5">
                            Mod: {item.customization}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {order.specialInstructions && (
                    <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-xs text-amber-900">
                      <MessageSquareWarning className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                      <span>{order.specialInstructions}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Target Prep: {targetPrep}m</span>
                    <span>
                      {order.inventoryDeducted ? 'Stock Deducted' : 'Pending Deduction'}
                    </span>
                  </div>

                  {nextStatus ? (
                    <button
                      type="button"
                      disabled={updatingId === order._id}
                      onClick={() => handleAdvanceStatus(order, nextStatus)}
                      className="w-full py-2.5 px-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      <span>{updatingId === order._id ? 'Updating...' : btnLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <div className="px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-800 text-center">
                      {order.delivery?.riderName
                        ? `Rider Assigned: ${order.delivery.riderName}`
                        : 'Awaiting Rider Pickup'}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <DashboardLayout
      title="Kitchen Display System (KDS)"
      subtitle="Live paid order tickets, preparation timers, and ingredient usage logging"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={fetchData}
    >
      {loading ? (
        <LoadingSpinner label="Loading kitchen tickets..." />
      ) : activeTab === 'kds' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {renderKanbanColumn(
            'Order Placed',
            'order_placed',
            Clock,
            'bg-amber-50 text-amber-600',
            'preparing',
            'Start Preparing (Auto-Deduct Stock)'
          )}
          {renderKanbanColumn(
            'Preparing',
            'preparing',
            Flame,
            'bg-brand-50 text-brand-600',
            'ready_for_pickup',
            'Mark Ready for Pickup'
          )}
          {renderKanbanColumn(
            'Ready for Pickup',
            'ready_for_pickup',
            PackageCheck,
            'bg-sky-50 text-sky-600',
            null,
            ''
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {lowStockCount > 0 && (
            <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 flex items-center gap-3 text-sm text-rose-800">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>
                <strong>{lowStockCount} ingredient(s)</strong> are at or below minimum threshold. Notify the Kitchen Manager for restock.
              </span>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="text-[19px] font-semibold text-slate-900">
                Kitchen Stock & Manual Usage Log
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="text-left px-5 py-3 font-semibold">Ingredient</th>
                    <th className="text-right px-4 py-3 font-semibold">Available</th>
                    <th className="text-right px-4 py-3 font-semibold">Threshold</th>
                    <th className="text-left px-4 py-3 font-semibold">Status</th>
                    <th className="text-right px-5 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ingredients.map((ing) => (
                    <tr key={ing._id} className={ing.isLowStock ? 'bg-rose-50/40' : ''}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900">{ing.name}</p>
                        <p className="text-xs text-slate-500">{ing.category}</p>
                      </td>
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
                            setUsageTarget(ing);
                            setUsageQty('1');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                        >
                          <MinusCircle className="w-3.5 h-3.5 text-brand-600" />
                          <span>Log Usage</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(usageTarget)}
        onClose={() => setUsageTarget(null)}
        title={`Log Usage · ${usageTarget?.name || ''}`}
        subtitle={`Available: ${usageTarget?.currentStock} ${usageTarget?.unit}`}
      >
        <form onSubmit={handleLogUsage} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Quantity Used ({usageTarget?.unit})
            </label>
            <input
              type="number"
              step="0.05"
              min="0.05"
              max={usageTarget?.currentStock}
              required
              value={usageQty}
              onChange={(e) => setUsageQty(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Reason / Station</label>
            <input
              type="text"
              value={usageNotes}
              onChange={(e) => setUsageNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submittingUsage}
            className="w-full py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm"
          >
            {submittingUsage ? 'Recording...' : 'Record Ingredient Usage'}
          </button>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
