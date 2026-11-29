import React from 'react';
import { Printer, CheckCircle2, ChefHat } from 'lucide-react';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';

export default function ReceiptModal({ open, onClose, order }) {
  if (!order) return null;
  const payment = order.payment;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Electronic Tax Invoice & Receipt"
      subtitle={`Order ${order.orderNumber}`}
      maxWidth="max-w-xl"
    >
      <div className="print-full space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
              <ChefHat className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">KitchenPulse Multi-Brand Hub</h4>
              <p className="text-xs text-slate-500">GSTIN: 29AABCK1234F1Z5 (Demo)</p>
            </div>
          </div>
          <div className="text-right">
            <StatusBadge status={order.paymentStatus} />
            <p className="text-xs text-slate-500 mt-1">
              {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 rounded-xl p-4 text-sm">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase">Customer</p>
            <p className="font-semibold text-slate-900">{order.customerName}</p>
            <p className="text-xs text-slate-600 mt-0.5">{order.deliveryAddress}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-medium text-slate-400 uppercase">Payment Reference</p>
            <p className="font-mono text-xs font-semibold text-slate-900 mt-0.5">
              {payment?.transactionId || 'Pending'}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Receipt: {payment?.receiptNumber || '—'} ·{' '}
              {payment?.method ? payment.method.toUpperCase() : '—'}
            </p>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Item & Brand</th>
                <th className="text-center px-3 py-2.5 font-semibold">Qty</th>
                <th className="text-right px-4 py-2.5 font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {item.brandName}
                      {item.customization ? ` · ${item.customization}` : ''}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-center text-slate-700">{item.quantity}</td>
                  <td className="px-4 py-3 text-right font-medium text-slate-900">
                    ₹{item.price * item.quantity}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-2 text-sm bg-slate-50 rounded-xl p-4">
          <div className="flex justify-between text-slate-600">
            <span>Item Subtotal</span>
            <span>₹{order.billing?.subtotal}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>GST (5%)</span>
            <span>₹{order.billing?.gstAmount}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Eco Packaging & Handling</span>
            <span>₹{order.billing?.packagingFee}</span>
          </div>
          <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
            <span>Grand Total</span>
            <span>₹{order.billing?.grandTotal}</span>
          </div>
        </div>

        {payment?.status === 'success' && (
          <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Paid via {payment.method.toUpperCase()} ({payment.methodDetails || 'Verified'})
            </span>
          </div>
        )}

        <div className="no-print flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
