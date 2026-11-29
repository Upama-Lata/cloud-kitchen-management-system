import React from 'react';

const STATUS_MAP = {
  pending_payment: { label: 'Pending Payment', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  order_placed: { label: 'Order Placed', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  preparing: { label: 'Preparing', cls: 'bg-brand-50 text-brand-700 border-brand-200' },
  ready_for_pickup: { label: 'Ready for Pickup', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  out_for_delivery: { label: 'Out for Delivery', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  delivered: { label: 'Delivered', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  cancelled: { label: 'Cancelled', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  unassigned: { label: 'Awaiting Rider', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  assigned: { label: 'Assigned', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  paid: { label: 'Paid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  success: { label: 'Success', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  failed: { label: 'Failed', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  refunded: { label: 'Refunded', cls: 'bg-purple-50 text-purple-700 border-purple-200' },
  low_stock: { label: 'Low Stock Alert', cls: 'bg-rose-50 text-rose-700 border-rose-300' },
  healthy: { label: 'In Stock', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  info: { label: 'Info', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  warning: { label: 'Warning', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  security: { label: 'Security Alert', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  error: { label: 'Error', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export default function StatusBadge({ status, customLabel }) {
  const cfg = STATUS_MAP[status] || {
    label: String(status || '').replace(/_/g, ' '),
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.cls}`}
    >
      {customLabel || cfg.label}
    </span>
  );
}
