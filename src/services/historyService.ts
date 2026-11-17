import { uid } from '../lib/ids';
import type { HistoryType, ProductHistoryEntry } from '../types/domain';
import { db, type NotificationRow } from './db';

/** RN06 — histórico imutável de cada par. */
export function addHistory(productId: string, tipo: HistoryType, descricao: string, autorId?: string): void {
  const entry: ProductHistoryEntry = { id: uid('his'), productId, em: new Date().toISOString(), tipo, descricao, autorId };
  db.update('history', (rows) => [...rows, entry]);
}

export function historyOf(productId: string): ProductHistoryEntry[] {
  return db
    .get('history')
    .filter((h) => h.productId === productId)
    .sort((a, b) => b.em.localeCompare(a.em));
}

/** Notificação assíncrona para um usuário (ex.: reserva expirada detectada por outra aba). */
export function notify(userId: string, message: string, tone: NotificationRow['tone'] = 'info'): void {
  db.update('notifications', (rows) => [
    ...rows,
    { id: uid('ntf'), userId, message, tone, em: new Date().toISOString() },
  ]);
}

export function takeNotifications(userId: string): NotificationRow[] {
  const all = db.get('notifications');
  const mine = all.filter((n) => n.userId === userId);
  if (mine.length) db.set('notifications', all.filter((n) => n.userId !== userId));
  return mine;
}
