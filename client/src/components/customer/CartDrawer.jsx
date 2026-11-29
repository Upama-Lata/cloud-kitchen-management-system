import React, { useMemo, useState } from 'react';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  MapPin,
  MessageSquare,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import FoodImage from '../common/FoodImage';

export default function CartDrawer({ open, onClose, onCheckout, submitting }) {
  const { user } = useAuth();
  const {
    items,
    specialInstructions,
    setSpecialInstructions,
    updateQuantity,
    removeItem,
    billing,
  } = useCart();

  const [deliveryAddress, setDeliveryAddress] = useState(
    user?.address || 'Flat 402, Palm Grove Residency, Indiranagar, Bengaluru'
  );

  const groupedByBrand = useMemo(() => {
    const groups = new Map();
    for (const item of items) {
      const key = item.brandName || 'Kitchen Brand';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    return [...groups.entries()];
  }, [items]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-brand-600" />
            <div>
              <h3 className="text-lg font-bold text-slate-900">Your Multi-Brand Cart</h3>
              <p className="text-xs text-slate-500">
                {billing.totalCount} item(s) across {billing.brandCount} virtual brand(s)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="font-semibold text-slate-800">Your cart is empty</p>
              <p className="text-sm text-slate-500 mt-1">
                Mix and match dishes from any of our cloud kitchen brands in one order.
              </p>
            </div>
          ) : (
            <>
              {groupedByBrand.map(([brandName, brandItems]) => (
                <div
                  key={brandName}
                  className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50/50"
                >
                  <div className="px-4 py-2 bg-slate-100/80 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                    {brandName}
                  </div>
                  <div className="divide-y divide-slate-100 bg-white">
                    {brandItems.map((item) => (
                      <div
                        key={`${item.menuItemId}-${item.customization || ''}`}
                        className="p-3.5 flex items-center gap-3"
                      >
                        <FoodImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-14 h-14 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            ₹{item.price} each
                            {item.customization ? ` · ${item.customization}` : ''}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(item.menuItemId, item.customization, -1)
                                }
                                className="p-1 text-slate-600 hover:text-brand-600"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-xs font-bold text-slate-900">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(item.menuItemId, item.customization, 1)
                                }
                                className="p-1 text-slate-600 hover:text-brand-600"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeItem(item.menuItemId, item.customization)}
                              className="p-1 text-slate-400 hover:text-rose-600"
                              aria-label="Remove item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <p className="text-sm font-bold text-slate-900 shrink-0">
                          ₹{item.price * item.quantity}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="space-y-3">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Special Cooking Instructions</span>
                  </label>
                  <textarea
                    rows={2}
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    placeholder="e.g., Less spicy, pack gravy separately, no onions..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Delivery Address</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Enter full delivery address"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>₹{billing.subtotal}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>GST (5%)</span>
                <span>₹{billing.gstAmount}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Packaging Fee</span>
                <span>₹{billing.packagingFee}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Grand Total</span>
                <span>₹{billing.grandTotal}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting || !deliveryAddress.trim()}
              onClick={() => onCheckout(deliveryAddress)}
              className="w-full py-3 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating Order...</span>
                </>
              ) : (
                <>
                  <span>Proceed to Payment (₹{billing.grandTotal})</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
