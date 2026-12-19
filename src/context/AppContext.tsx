import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { CartSummary, UserProfile } from '../lib/types';

interface ToastMessage {
  id: string;
  text: string;
  kind: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: UserProfile | null;
  cart: CartSummary;
  authModalOpen: boolean;
  authModalTab: 'login' | 'register' | 'admin';
  openAuthModal: (tab?: 'login' | 'register' | 'admin') => void;
  closeAuthModal: () => void;
  setSession: (token: string, profile: UserProfile) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  refreshCart: () => Promise<void>;
  addToCart: (itemType: 'craft' | 'waste', itemId: string, quantity?: number) => Promise<boolean>;
  updateCartQty: (itemType: 'craft' | 'waste', itemId: string, quantity: number) => Promise<void>;
  removeFromCart: (itemType: 'craft' | 'waste', itemId: string) => Promise<void>;
  toggleWishlist: (productId: string) => Promise<boolean>;
  showToast: (text: string, kind?: 'success' | 'error' | 'info') => void;
}

const EMPTY_CART: CartSummary = { items: [], subtotal: 0, itemCount: 0, estimatedEcoPoints: 0 };

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [cart, setCart] = useState<CartSummary>(EMPTY_CART);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register' | 'admin'>('login');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((text: string, kind: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const data = await apiRequest<CartSummary>('/api/cart');
      setCart(data);
    } catch {
      setCart(EMPTY_CART);
    }
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: UserProfile; cartCount: number }>('/api/auth/me');
      setUser(data.user);
      await refreshCart();
    } catch {
      setUser(null);
      setCart(EMPTY_CART);
    }
  }, [refreshCart]);

  const openAuthModal = useCallback((tab: 'login' | 'register' | 'admin' = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const setSession = useCallback(
    async (token: string, profile: UserProfile) => {
      setAuthToken(token);
      setUser(profile);
      setAuthModalOpen(false);
      await refreshCart();
    },
    [refreshCart],
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setCart(EMPTY_CART);
    showToast('Signed out of EcoCraft.', 'info');
  }, [showToast]);

  const addToCart = useCallback(
    async (itemType: 'craft' | 'waste', itemId: string, quantity = 1): Promise<boolean> => {
      if (!user) {
        openAuthModal('login');
        showToast('Sign in to add items to your cart and earn Eco Points.', 'info');
        return false;
      }
      try {
        const updated = await apiRequest<CartSummary>('/api/cart', {
          method: 'POST',
          body: JSON.stringify({ itemType, itemId, quantity }),
        });
        setCart(updated);
        showToast('Added to cart.', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not add item.', 'error');
        return false;
      }
    },
    [user, openAuthModal, showToast],
  );

  const updateCartQty = useCallback(
    async (itemType: 'craft' | 'waste', itemId: string, quantity: number) => {
      try {
        const updated = await apiRequest<CartSummary>('/api/cart', {
          method: 'PUT',
          body: JSON.stringify({ itemType, itemId, quantity }),
        });
        setCart(updated);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update quantity.', 'error');
      }
    },
    [showToast],
  );

  const removeFromCart = useCallback(
    async (itemType: 'craft' | 'waste', itemId: string) => {
      try {
        const updated = await apiRequest<CartSummary>(`/api/cart/${itemType}/${itemId}`, {
          method: 'DELETE',
        });
        setCart(updated);
        showToast('Removed from cart.', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not remove item.', 'error');
      }
    },
    [showToast],
  );

  const toggleWishlist = useCallback(
    async (productId: string): Promise<boolean> => {
      if (!user) {
        openAuthModal('login');
        showToast('Sign in to save crafts to your wishlist.', 'info');
        return false;
      }
      try {
        const res = await apiRequest<{ wishlist: string[]; wishlisted: boolean }>(
          `/api/crafts/${productId}/wishlist`,
          { method: 'POST' },
        );
        setUser((prev) => (prev ? { ...prev, wishlist: res.wishlist } : prev));
        showToast(res.wishlisted ? 'Saved to wishlist.' : 'Removed from wishlist.', 'info');
        return res.wishlisted;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update wishlist.', 'error');
        return false;
      }
    },
    [user, openAuthModal, showToast],
  );

  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && authModalOpen) {
        setAuthModalOpen(false);
      }
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [authModalOpen]);

  return (
    <AppContext.Provider
      value={{
        user,
        cart,
        authModalOpen,
        authModalTab,
        openAuthModal,
        closeAuthModal,
        setSession,
        logout,
        refreshMe,
        refreshCart,
        addToCart,
        updateCartQty,
        removeFromCart,
        toggleWishlist,
        showToast,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto animate-soft-in px-4 py-3 text-sm font-medium rounded-lg shadow-sm border ${
                toast.kind === 'error'
                  ? 'bg-red-50 text-red-900 border-red-200'
                  : toast.kind === 'info'
                    ? 'bg-white text-[#16231B] border-[#E2E8DF]'
                    : 'bg-[#16231B] text-white border-[#16231B]'
              }`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
