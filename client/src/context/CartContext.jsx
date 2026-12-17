import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cartItems, setCartItems] = useState([]);
  const [cartLoading, setCartLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCartItems([]);
      return;
    }
    setCartLoading(true);
    try {
      const res = await api.get('/cart');
      setCartItems(res.data.items || []);
    } catch {
      setCartItems([]);
    } finally {
      setCartLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = async (itemId) => {
    await api.post('/cart', { itemId });
    await refreshCart();
  };

  const removeFromCart = async (itemId) => {
    await api.delete(`/cart/${itemId}`);
    await refreshCart();
  };

  const sendCart = async (payload) => {
    const res = await api.post('/cart/send', payload);
    await refreshCart();
    return res.data;
  };

  const cartItemIds = new Set(
    cartItems.map((c) => c.itemId?._id || c.itemId).filter(Boolean)
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartCount: cartItems.length,
        cartItemIds,
        cartLoading,
        refreshCart,
        addToCart,
        removeFromCart,
        sendCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
