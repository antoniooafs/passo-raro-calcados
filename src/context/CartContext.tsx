import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { cartService, type CartView } from '../services/cartService';
import { db } from '../services/db';
import { takeNotifications } from '../services/historyService';
import { sweepReservations } from '../services/reservationService';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

interface CartApi {
  cart: CartView | null;
  count: number;
  add: (productId: string, tamanho: number, quantidade?: number) => Promise<CartView>;
  setQuantity: (productId: string, tamanho: number, quantidade: number) => Promise<void>;
  remove: (productId: string, tamanho: number) => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const [cart, setCart] = useState<CartView | null>(null);
  const isClient = user?.role === 'cliente';

  const refresh = useCallback(async () => {
    if (!isClient) return setCart(null);
    try {
      setCart(await cartService.get());
    } catch {
      setCart(null);
    }
  }, [isClient]);

  useEffect(() => {
    void refresh();
    return db.subscribe((t) => {
      if (t === 'carts' || t === 'reservations' || t === 'products') void refresh();
    });
  }, [refresh, user?.id]);

  // RN01 — relógio de expiração das reservas + avisos (exceção "Expiração do tempo limite").
  useEffect(() => {
    if (!user) return;
    const tick = () => {
      sweepReservations();
      takeNotifications(user.id).forEach((n) => toast.push({ tone: n.tone, title: 'Reserva expirada', message: n.message }));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [user, toast]);

  const api = useMemo<CartApi>(
    () => ({
      cart,
      count: cart?.count ?? 0,
      refresh,
      add: async (productId, tamanho, quantidade = 1) => {
        const v = await cartService.add(productId, tamanho, quantidade);
        setCart(v);
        return v;
      },
      setQuantity: async (productId, tamanho, quantidade) => {
        setCart(await cartService.setQuantity(productId, tamanho, quantidade));
      },
      remove: async (productId, tamanho) => {
        setCart(await cartService.remove(productId, tamanho));
      },
    }),
    [cart, refresh],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useCart(): CartApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart fora do CartProvider');
  return c;
}
