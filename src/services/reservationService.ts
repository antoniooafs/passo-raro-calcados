/**
 * RN01 — Bloqueio de estoque de itens únicos por 15 minutos.
 * Toda alteração ocorre dentro de withLock (atomicidade entre abas — RNF10).
 */
import { CONFIG, MSG } from '../config';
import { uid } from '../lib/ids';
import type { Product, Reservation, User } from '../types/domain';
import { ApiError } from './api';
import { db } from './db';
import { addHistory, notify } from './historyService';

export function reservationDurationMs(): number {
  const demo = db.get('settings').demoShortReservation;
  return (demo ? CONFIG.DEMO_RESERVATION_MINUTES : CONFIG.RESERVATION_MINUTES) * 60_000;
}

/** Item único = colecionável (sempre quantidade 1). */
export const isUnique = (p: Pick<Product, 'kind'>) => p.kind === 'colecionavel';

/**
 * Expira reservas vencidas, devolve o item ao catálogo, remove-o do carrinho
 * e avisa o cliente (exceção "Expiração do tempo limite da reserva" — UC06).
 * Varredura preguiçosa: chamada antes de qualquer leitura relevante.
 */
export function sweepReservations(now = Date.now()): number {
  const all = db.get('reservations');
  const expired = all.filter((r) => r.status === 'ativa' && Date.parse(r.expiraEm) <= now);
  if (!expired.length) return 0;
  db.set(
    'reservations',
    all.map((r) => (expired.some((e) => e.id === r.id) ? { ...r, status: 'expirada' as const } : r)),
  );
  db.update('carts', (carts) =>
    carts.map((c) => {
      const mine = expired.filter((e) => e.userId === c.userId).map((e) => e.productId);
      return mine.length ? { ...c, itens: c.itens.filter((i) => !mine.includes(i.productId)) } : c;
    }),
  );
  db.update('checkouts', (rows) =>
    rows.map((s) =>
      s.status === 'aberta' && s.reservationIds.some((id) => expired.some((e) => e.id === id))
        ? { ...s, status: 'expirada' as const }
        : s,
    ),
  );
  const products = db.get('products');
  for (const r of expired) {
    const nome = products.find((p) => p.id === r.productId)?.nome ?? 'Produto';
    addHistory(r.productId, 'reserva_expirada', 'Reserva expirou sem pagamento; item devolvido ao catálogo.');
    notify(r.userId, `${nome}: ${MSG.EXPIRADO}`, 'warning');
  }
  return expired.length;
}

export function activeReservation(productId: string, now = Date.now()): Reservation | undefined {
  return db
    .get('reservations')
    .find((r) => r.productId === productId && r.status === 'ativa' && Date.parse(r.expiraEm) > now);
}

export function activeReservationsOf(userId: string): Reservation[] {
  const now = Date.now();
  return db.get('reservations').filter((r) => r.userId === userId && r.status === 'ativa' && Date.parse(r.expiraEm) > now);
}

/**
 * Cria (ou devolve a existente) reserva exclusiva. DEVE ser chamada dentro de withLock('reservas').
 * Conflito → MSG.CONFLITO (texto literal do Lab02).
 */
export function reserveUnsafe(user: User, productId: string, now = Date.now()): Reservation {
  sweepReservations(now);
  const product = db.get('products').find((p) => p.id === productId);
  if (!product || product.status !== 'ativo' || !product.tamanhos.some((t) => t.quantidade > 0))
    throw new ApiError('OUT_OF_STOCK', MSG.INDISPONIVEL);
  if (!isUnique(product)) throw new ApiError('VALIDATION', 'Apenas itens únicos são reservados.');

  const current = activeReservation(productId, now);
  if (current) {
    if (current.userId === user.id) return current; // não renova (RN01)
    throw new ApiError('RESERVATION_CONFLICT', MSG.CONFLITO, { expiraEm: current.expiraEm });
  }
  const r: Reservation = {
    id: uid('rsv'),
    productId,
    userId: user.id,
    criadaEm: new Date(now).toISOString(),
    expiraEm: new Date(now + reservationDurationMs()).toISOString(),
    status: 'ativa',
  };
  db.update('reservations', (rows) => [...rows, r]);
  addHistory(productId, 'reserva', `Reservado com exclusividade até ${new Date(r.expiraEm).toLocaleTimeString('pt-BR')}.`, user.id);
  return r;
}

/** Libera a reserva do usuário (item removido do carrinho). */
export function releaseUnsafe(userId: string, productId: string): void {
  const r = activeReservation(productId);
  if (!r || r.userId !== userId) return;
  db.update('reservations', (rows) => rows.map((x) => (x.id === r.id ? { ...x, status: 'liberada' as const } : x)));
  addHistory(productId, 'reserva_liberada', 'Cliente removeu o item do carrinho; reserva liberada.', userId);
}

export function convertUnsafe(reservationIds: string[]): void {
  db.update('reservations', (rows) =>
    rows.map((x) => (reservationIds.includes(x.id) ? { ...x, status: 'convertida' as const } : x)),
  );
}
