import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  PackageCheck,
  Bike,
  MapPin,
  Navigation,
} from 'lucide-react';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import api from '../../api/axios';

const STAGES = [
  { key: 'order_placed', label: 'Order Placed', desc: 'Payment confirmed & queued for kitchen', icon: Clock },
  { key: 'preparing', label: 'Preparing', desc: 'Chefs are cooking your items', icon: Flame },
  { key: 'ready_for_pickup', label: 'Ready for Pickup', desc: 'Sealed and waiting for rider', icon: PackageCheck },
  { key: 'out_for_delivery', label: 'Out for Delivery', desc: 'Rider is on the way', icon: Bike },
  { key: 'delivered', label: 'Delivered', desc: 'Enjoy your meal!', icon: CheckCircle2 },
];

export default function OrderTrackingModal({ open, onClose, initialOrder }) {
  const [order, setOrder] = useState(initialOrder);

  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  // Poll live order updates every 8s while modal is open (Vercel-compatible polling)
  useEffect(() => {
    if (!open || !initialOrder?._id) return undefined;
    const poll = async () => {
      try {
        const { data } = await api.get(`/orders/${initialOrder._id}`);
        setOrder(data.order);
      } catch {
        // Ignore transient polling error
      }
    };
    const timer = setInterval(poll, 8000);
    return () => clearInterval(timer);
  }, [open, initialOrder?._id]);

  if (!order) return null;

  const currentIdx = STAGES.findIndex((s) => s.key === order.orderStatus);
  const delivery = order.delivery;
  const eta =
    delivery?.estimatedMinutes !== undefined
      ? delivery.estimatedMinutes
      : order.estimatedDeliveryMinutes;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Live Tracking · ${order.orderNumber}`}
      subtitle="Auto-refreshes every 8 seconds"
      maxWidth="max-w-xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-brand-50/70 border border-brand-200/70 rounded-xl p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              Current Status
            </p>
            <div className="mt-1 flex items-center gap-2">
              <StatusBadge status={order.orderStatus} />
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              Estimated Arrival (Demo ETA)
            </p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              {order.orderStatus === 'delivered'
                ? 'Delivered'
                : order.orderStatus === 'cancelled'
                ? 'Cancelled'
                : `${eta || 25} mins`}
            </p>
          </div>
        </div>

        {/* Timeline */}
        {order.orderStatus === 'cancelled' ? (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            This order was cancelled. {order.cancellationReason || ''}
          </div>
        ) : (
          <div className="space-y-4 pl-1">
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isCompleted = currentIdx >= idx;
              const isCurrent = currentIdx === idx;
              return (
                <div key={stage.key} className="flex items-start gap-3.5">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border transition-all ${
                      isCompleted
                        ? 'bg-brand-500 text-white border-brand-500 shadow-sm'
                        : 'bg-slate-100 text-slate-400 border-slate-200'
                    } ${isCurrent ? 'ring-4 ring-brand-100' : ''}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="pt-0.5">
                    <p
                      className={`text-sm font-semibold ${
                        isCompleted ? 'text-slate-900' : 'text-slate-400'
                      }`}
                    >
                      {stage.label}
                    </p>
                    <p className="text-xs text-slate-500">{stage.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Simulated GPS / Rider Card clearly labeled as Demo Data */}
        {delivery && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Navigation className="w-4 h-4 text-brand-600" />
                <span>Dispatch Checkpoint</span>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                Demo Data · Simulated GPS/ETA
              </span>
            </div>
            <p className="text-sm text-slate-700">
              {delivery.simulatedGps?.checkpointLabel || 'Kitchen Hub'}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
              <span>
                Rider: <strong className="text-slate-700">{delivery.riderName || 'Awaiting assignment'}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                Lat {delivery.simulatedGps?.lat?.toFixed(4)}, Lng {delivery.simulatedGps?.lng?.toFixed(4)}
              </span>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
