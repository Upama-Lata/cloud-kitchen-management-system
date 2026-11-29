import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bike,
  CheckCircle2,
  MapPin,
  Phone,
  Navigation,
  Clock,
  Power,
  PackageCheck,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';

export default function DeliveryDashboard() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('queue');
  const [deliveries, setDeliveries] = useState([]);
  const [isAvailable, setIsAvailable] = useState(Boolean(user?.isAvailable));
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const fetchDeliveries = useCallback(async () => {
    try {
      const { data } = await api.get('/delivery/orders');
      setDeliveries(data.deliveries || []);
      if (data.isAvailable !== undefined) {
        setIsAvailable(data.isAvailable);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load delivery queue.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchDeliveries();
    const timer = setInterval(fetchDeliveries, 8000);
    return () => clearInterval(timer);
  }, [fetchDeliveries]);

  const handleToggleAvailability = async () => {
    try {
      const { data } = await api.patch('/delivery/availability', {
        isAvailable: !isAvailable,
      });
      setIsAvailable(data.isAvailable);
      if (data.user) updateUser(data.user);
      showToast(
        data.isAvailable ? 'You are now Available for deliveries.' : 'You are now Offline.',
        'info'
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update availability.', 'error');
    }
  };

  const handleAccept = async (delivery) => {
    setBusyId(delivery._id);
    try {
      await api.post(`/delivery/${delivery._id}/accept`);
      showToast(`Accepted order ${delivery.orderNumber}!`, 'success');
      await fetchDeliveries();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not accept delivery.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvanceDelivery = async (delivery, nextStatus) => {
    setBusyId(delivery._id);
    try {
      await api.patch(`/delivery/${delivery._id}/status`, { status: nextStatus });
      showToast(
        nextStatus === 'out_for_delivery'
          ? `${delivery.orderNumber} marked Out for Delivery!`
          : `${delivery.orderNumber} marked Delivered!`,
        'success'
      );
      await fetchDeliveries();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update delivery status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openJobs = useMemo(
    () => deliveries.filter((d) => d.status === 'unassigned'),
    [deliveries]
  );
  const myActive = useMemo(
    () => deliveries.filter((d) => ['assigned', 'out_for_delivery'].includes(d.status)),
    [deliveries]
  );
  const myCompleted = useMemo(
    () => deliveries.filter((d) => d.status === 'delivered'),
    [deliveries]
  );

  const navItems = [
    {
      id: 'queue',
      label: 'Active & Available Jobs',
      icon: Bike,
      badge: openJobs.length + myActive.length,
    },
    { id: 'completed', label: 'Completed Deliveries', icon: CheckCircle2, badge: myCompleted.length },
  ];

  return (
    <DashboardLayout
      title="Delivery Rider Console"
      subtitle="Accept kitchen dispatches and update live delivery progress"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={fetchDeliveries}
      headerActions={
        <button
          type="button"
          onClick={handleToggleAvailability}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
            isAvailable
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
              : 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <Power className="w-4 h-4" />
          <span>{isAvailable ? 'Available' : 'Offline'}</span>
        </button>
      }
    >
      {loading ? (
        <LoadingSpinner label="Loading dispatch queue..." />
      ) : (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Available Dispatch Queue"
              value={openJobs.length}
              subtitle="Ready to accept"
              icon={PackageCheck}
              accent="amber"
            />
            <StatCard
              title="My Active Deliveries"
              value={myActive.length}
              subtitle="Assigned or Out for Delivery"
              icon={Bike}
              accent="orange"
            />
            <StatCard
              title="Completed Deliveries"
              value={myCompleted.length}
              subtitle="Successfully handed over"
              icon={CheckCircle2}
              accent="emerald"
            />
          </div>

          {activeTab === 'queue' ? (
            <div className="space-y-6">
              {/* My Active Deliveries */}
              <div className="space-y-3">
                <h2 className="text-[20px] font-semibold text-slate-900">
                  My Assigned & Active Deliveries ({myActive.length})
                </h2>

                {myActive.length === 0 ? (
                  <EmptyState
                    icon={Bike}
                    title="No active deliveries assigned"
                    description="Accept an incoming order from the Available Dispatch Queue below."
                  />
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {myActive.map((del) => {
                      const kitchenStatus = del.orderId?.orderStatus;
                      const isFoodReady =
                        kitchenStatus === 'ready_for_pickup' ||
                        kitchenStatus === 'out_for_delivery';

                      return (
                        <div
                          key={del._id}
                          className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-soft space-y-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="text-base font-bold text-slate-900">
                                  {del.orderNumber}
                                </h3>
                                <StatusBadge status={del.status} />
                              </div>
                              <p className="text-xs text-slate-500 mt-1">
                                Kitchen Status:{' '}
                                <strong className="text-slate-700">
                                  {(kitchenStatus || '').replace(/_/g, ' ')}
                                </strong>
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                              Demo Data · ETA {del.estimatedMinutes}m
                            </span>
                          </div>

                          <div className="space-y-1.5 text-sm bg-slate-50 rounded-xl p-3.5">
                            <p className="font-semibold text-slate-900">{del.customerName}</p>
                            <p className="text-xs text-slate-600 flex items-start gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-brand-500 shrink-0 mt-0.5" />
                              <span>{del.deliveryAddress}</span>
                            </p>
                            {del.customerPhone && (
                              <p className="text-xs text-slate-600 flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                                <span>{del.customerPhone}</span>
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Navigation className="w-3.5 h-3.5 text-brand-500" />
                              {del.simulatedGps?.checkpointLabel}
                            </span>
                          </div>

                          {del.status === 'assigned' && (
                            <button
                              type="button"
                              disabled={busyId === del._id || !isFoodReady}
                              onClick={() => handleAdvanceDelivery(del, 'out_for_delivery')}
                              className="w-full py-2.5 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold transition-colors disabled:bg-slate-200 disabled:text-slate-500"
                            >
                              {!isFoodReady
                                ? 'Waiting for Kitchen to Mark Ready for Pickup'
                                : busyId === del._id
                                ? 'Updating...'
                                : 'Pick Up & Start Delivery (Out for Delivery)'}
                            </button>
                          )}

                          {del.status === 'out_for_delivery' && (
                            <button
                              type="button"
                              disabled={busyId === del._id}
                              onClick={() => handleAdvanceDelivery(del, 'delivered')}
                              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
                            >
                              {busyId === del._id ? 'Updating...' : 'Mark as Delivered'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Open Unassigned Queue */}
              <div className="space-y-3">
                <h2 className="text-[20px] font-semibold text-slate-900">
                  Available Kitchen Dispatch Queue ({openJobs.length})
                </h2>

                {openJobs.length === 0 ? (
                  <EmptyState
                    icon={Clock}
                    title="No unassigned orders right now"
                    description="New paid orders will appear here for pickup acceptance."
                  />
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {openJobs.map((del) => (
                      <div
                        key={del._id}
                        className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-soft flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-base font-bold text-slate-900">
                              {del.orderNumber}
                            </h3>
                            <StatusBadge
                              status={del.orderId?.orderStatus || 'order_placed'}
                            />
                          </div>
                          <p className="text-sm font-medium text-slate-700 mt-2">
                            {del.customerName}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">{del.deliveryAddress}</p>
                        </div>

                        <button
                          type="button"
                          disabled={busyId === del._id || !isAvailable}
                          onClick={() => handleAccept(del)}
                          className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:bg-slate-200 disabled:text-slate-500"
                        >
                          {!isAvailable
                            ? 'Switch Availability On to Accept'
                            : busyId === del._id
                            ? 'Accepting...'
                            : 'Accept Delivery Assignment'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h2 className="text-[19px] font-semibold text-slate-900">
                  Completed Delivery History ({myCompleted.length})
                </h2>
              </div>
              {myCompleted.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No completed deliveries yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="text-left px-5 py-3 font-semibold">Order</th>
                        <th className="text-left px-4 py-3 font-semibold">Customer</th>
                        <th className="text-left px-4 py-3 font-semibold">Address</th>
                        <th className="text-left px-4 py-3 font-semibold">Delivered At</th>
                        <th className="text-left px-5 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {myCompleted.map((del) => (
                        <tr key={del._id}>
                          <td className="px-5 py-3 font-semibold text-slate-900">
                            {del.orderNumber}
                          </td>
                          <td className="px-4 py-3 text-slate-700">{del.customerName}</td>
                          <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                            {del.deliveryAddress}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {del.deliveredAt ? new Date(del.deliveredAt).toLocaleString() : '—'}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge status="delivered" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
