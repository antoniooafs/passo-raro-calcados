/**
 * RF05 — Carrinho vinculado somente ao usuário logado (RNF05).
 * Adicionar item único dispara a reserva exclusiva (RN01).
 */
import { CONFIG, MSG } from '../config';
import type { Cart, CartItem, Product, Reservation, User } from '../types/domain';
import { ApiError, delay } from './api';
import { requireUser } from './authService';
import { db, withLock } from './db';
import { availabilityOf, type Availability } from './productService';
import { activeReservation, isUnique, releaseUnsafe, reserveUnsafe, sweepReservations } from './reservationService';

export interface CartLine {
  item: CartItem;
  product: Product;
  availability: Availability;
  reservation?: Reservation;
  disponivelNoTamanho: number;
  total: number;
}

export interface CartView {
  lines: CartLine[];
  count: number;
  subtotal: number;
  frete: number;
  total: number;
  hasUnique: boolean;
  /** Primeira reserva a expirar — o checkout inteiro respeita esse limite. */
  earliestExpiry?: string;
}

export const shippingFor = (subtotal: number) =>
  subtotal === 0 || subtotal >= CONFIG.FREE_SHIPPING_FROM ? 0 : CONFIG.SHIPPING_FEE;

function cartOf(userId: string): Cart {
  return db.get('carts').find((c) => c.userId === userId) ?? { userId, itens: [] };
}

function saveCart(cart: Cart): void {
  db.update('carts', (rows) => [...rows.filter((c) => c.userId !== cart.userId), cart]);
}

export function buildCartView(user: User): CartView {
  const products = db.get('products');
  const lines: CartLine[] = [];
  for (const item of cartOf(user.id).itens) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) continue;
    const { availability } = availabilityOf(product, user.id);
    const reservation = isUnique(product) ? activeReservation(product.id) : undefined;
    lines.push({
      item,
      product,
      availability,
      reservation: reservation?.userId === user.id ? reservation : undefined,
      disponivelNoTamanho: product.tamanhos.find((t) => t.tamanho === item.tamanho)?.quantidade ?? 0,
      total: product.preco * item.quantidade,
    });
  }
  const subtotal = lines.reduce((a, l) => a + l.total, 0);
  const frete = shippingFor(subtotal);
  const expiries = lines.map((l) => l.reservation?.expiraEm).filter(Boolean) as string[];
  return {
    lines,
    count: lines.reduce((a, l) => a + l.item.quantidade, 0),
    subtotal,
    frete,
    total: subtotal + frete,
    hasUnique: lines.some((l) => isUnique(l.product)),
    earliestExpiry: expiries.sort()[0],
  };
}

export const cartService = {
  async get(): Promise<CartView> {
    const user = requireUser(['cliente']);
    sweepReservations();
    return buildCartView(user);
  },

  /** UC05 — adicionar ao carrinho. */
  async add(productId: string, tamanho: number, quantidade = 1): Promise<CartView> {
    const user = requireUser(['cliente']);
    await delay();
    return withLock('reservas', () => {
      sweepReservations();
      const product = db.get('products').find((p) => p.id === productId);
      if (!product || product.status !== 'ativo') throw new ApiError('OUT_OF_STOCK', MSG.INDISPONIVEL);
      const size = product.tamanhos.find((t) => t.tamanho === tamanho);
      if (!size || size.quantidade <= 0) throw new ApiError('OUT_OF_STOCK', MSG.INDISPONIVEL);

      const cart = cartOf(user.id);
      const existing = cart.itens.find((i) => i.productId === productId && i.tamanho === tamanho);

      if (isUnique(product)) {
        reserveUnsafe(user, productId); // lança RESERVATION_CONFLICT se outro cliente reservou
        if (!existing) cart.itens.push({ productId, tamanho, quantidade: 1, adicionadoEm: new Date().toISOString() });
      } else {
        const nextQty = (existing?.quantidade ?? 0) + quantidade;
        if (nextQty > size.quantidade)
          throw new ApiError('OUT_OF_STOCK', `Só há ${size.quantidade} unidade(s) do tamanho ${tamanho} em estoque.`);
        if (existing) existing.quantidade = nextQty;
        else cart.itens.push({ productId, tamanho, quantidade, adicionadoEm: new Date().toISOString() });
      }
      saveCart(cart);
      return buildCartView(user);
    });
  },

  async setQuantity(productId: string, tamanho: number, quantidade: number): Promise<CartView> {
    const user = requireUser(['cliente']);
    await delay(120);
    const product = db.get('products').find((p) => p.id === productId);
    if (!product) throw new ApiError('NOT_FOUND', 'Produto não encontrado.');
    if (isUnique(product)) throw new ApiError('VALIDATION', 'Itens colecionáveis são peças únicas.');
    const max = product.tamanhos.find((t) => t.tamanho === tamanho)?.quantidade ?? 0;
    if (quantidade < 1) return cartService.remove(productId, tamanho);
    if (quantidade > max) throw new ApiError('OUT_OF_STOCK', `Só há ${max} unidade(s) em estoque.`);
    const cart = cartOf(user.id);
    cart.itens = cart.itens.map((i) => (i.productId === productId && i.tamanho === tamanho ? { ...i, quantidade } : i));
    saveCart(cart);
    return buildCartView(user);
  },

  async remove(productId: string, tamanho: number): Promise<CartView> {
    const user = requireUser(['cliente']);
    await delay(120);
    return withLock('reservas', () => {
      const cart = cartOf(user.id);
      cart.itens = cart.itens.filter((i) => !(i.productId === productId && i.tamanho === tamanho));
      saveCart(cart);
      releaseUnsafe(user.id, productId);
      return buildCartView(user);
    });
  },
};

/** Usado pelo checkout após pagamento aprovado. */
export function removeFromCart(userId: string, productIds: { productId: string; tamanho: number }[]): void {
  const cart = cartOf(userId);
  cart.itens = cart.itens.filter((i) => !productIds.some((p) => p.productId === i.productId && p.tamanho === i.tamanho));
  saveCart(cart);
}
