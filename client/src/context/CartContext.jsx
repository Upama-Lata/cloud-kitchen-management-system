import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);

const GST_RATE = 0.05;
const PACKAGING_FEE = 35;

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem('ckms_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [specialInstructions, setSpecialInstructions] = useState('');

  useEffect(() => {
    localStorage.setItem('ckms_cart', JSON.stringify(items));
  }, [items]);

  const addItem = (menuItem, quantity = 1, customization = '') => {
    setItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.menuItemId === menuItem._id && (i.customization || '') === customization
      );
      if (idx > -1) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: next[idx].quantity + quantity,
        };
        return next;
      }
      return [
        ...prev,
        {
          menuItemId: menuItem._id,
          brandId: menuItem.brand?._id || menuItem.brandId?._id || menuItem.brandId,
          brandName: menuItem.brand?.name || menuItem.brandId?.name || 'Kitchen Brand',
          name: menuItem.name,
          price: menuItem.price,
          imageUrl: menuItem.imageUrl,
          prepTimeMinutes: menuItem.prepTimeMinutes,
          isVeg: menuItem.isVeg,
          quantity,
          customization,
        },
      ];
    });
  };

  const updateQuantity = (menuItemId, customization, delta) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.menuItemId === menuItemId && (item.customization || '') === (customization || '')) {
            return { ...item, quantity: item.quantity + delta };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (menuItemId, customization = '') => {
    setItems((prev) =>
      prev.filter(
        (item) =>
          !(item.menuItemId === menuItemId && (item.customization || '') === customization)
      )
    );
  };

  const clearCart = () => {
    setItems([]);
    setSpecialInstructions('');
    localStorage.removeItem('ckms_cart');
  };

  const billing = useMemo(() => {
    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const gstAmount = items.length > 0 ? Math.round(subtotal * GST_RATE) : 0;
    const packagingFee = items.length > 0 ? PACKAGING_FEE : 0;
    const grandTotal = subtotal + gstAmount + packagingFee;
    const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const brandCount = new Set(items.map((i) => i.brandName)).size;

    return {
      subtotal,
      gstAmount,
      packagingFee,
      grandTotal,
      totalCount,
      brandCount,
    };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        specialInstructions,
        setSpecialInstructions,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        billing,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
