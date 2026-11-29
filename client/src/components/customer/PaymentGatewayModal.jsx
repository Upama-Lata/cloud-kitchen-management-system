import React, { useState } from 'react';
import {
  Smartphone,
  CreditCard,
  Landmark,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  Loader2,
} from 'lucide-react';
import Modal from '../common/Modal';
import api from '../../api/axios';
import { useToast } from '../../context/ToastContext';

const METHODS = [
  { id: 'upi', label: 'UPI', icon: Smartphone },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'netbanking', label: 'NetBanking', icon: Landmark },
];

export default function PaymentGatewayModal({ open, onClose, order, onPaymentComplete }) {
  const { showToast } = useToast();
  const [method, setMethod] = useState('upi');
  const [upiId, setUpiId] = useState('aarav@okaxis');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardExpiry, setCardExpiry] = useState('09/29');
  const [cardCvv, setCardCvv] = useState('424');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [processing, setProcessing] = useState(false);

  if (!order) return null;

  const getMethodDetails = () => {
    if (method === 'upi') return upiId || 'upi@demo';
    if (method === 'card') return `CARD •••• ${cardNumber.slice(-4) || '4242'}`;
    return `${bankName} NetBanking`;
  };

  const handleSimulate = async (outcome) => {
    setProcessing(true);
    try {
      const idempotencyKey = `pay-${order._id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const { data } = await api.post('/payments/process', {
        orderId: order._id,
        method,
        methodDetails: getMethodDetails(),
        outcome,
        idempotencyKey,
      });

      showToast(data.message || 'Payment processed!', 'success');
      onPaymentComplete?.(data);
    } catch (err) {
      const resData = err.response?.data;
      if (resData?.status === 'failed') {
        showToast(resData.message || 'Simulated payment failed.', 'warning');
        onPaymentComplete?.(resData);
      } else {
        showToast(resData?.message || 'Payment error occurred.', 'error');
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={processing ? undefined : onClose}
      title="KitchenPulse Simulated Payment Gateway"
      subtitle={`Order ${order.orderNumber} · Total Payable: ₹${order.billing?.grandTotal}`}
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between bg-slate-900 text-white rounded-xl p-4">
          <div>
            <p className="text-xs text-slate-300">Payable Amount</p>
            <p className="text-2xl font-bold">₹{order.billing?.grandTotal}</p>
          </div>
          <div className="flex items-center gap-1.5 text-xs bg-emerald-500/20 text-emerald-300 px-3 py-1.5 rounded-full border border-emerald-500/30">
            <ShieldCheck className="w-4 h-4" />
            <span>256-bit Simulated Checkout</span>
          </div>
        </div>

        {/* Payment Method Selector */}
        <div className="grid grid-cols-3 gap-2.5">
          {METHODS.map((m) => {
            const Icon = m.icon;
            const active = method === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethod(m.id)}
                className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                  active
                    ? 'border-brand-500 bg-brand-50 text-brand-700 shadow-sm'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs font-semibold">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Method Fields */}
        {method === 'upi' && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              UPI ID / VPA
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="username@okaxis"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            />
          </div>
        )}

        {method === 'card' && (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Card Number
              </label>
              <input
                type="text"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Expiry</label>
                <input
                  type="text"
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">CVV</label>
                <input
                  type="password"
                  value={cardCvv}
                  onChange={(e) => setCardCvv(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {method === 'netbanking' && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Select Bank
            </label>
            <select
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="HDFC Bank">HDFC Bank</option>
              <option value="ICICI Bank">ICICI Bank</option>
              <option value="State Bank of India">State Bank of India</option>
              <option value="Axis Bank">Axis Bank</option>
            </select>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2.5 pt-2">
          <button
            type="button"
            disabled={processing}
            onClick={() => handleSimulate('success')}
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {processing && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Complete Payment · ₹{order.billing?.grandTotal}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={processing}
              onClick={() => handleSimulate('failure')}
              className="py-2.5 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-medium text-xs flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Simulate Failure</span>
            </button>
            <button
              type="button"
              disabled={processing}
              onClick={() => handleSimulate('cancelled')}
              className="py-2.5 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium text-xs flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Cancel Payment</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
