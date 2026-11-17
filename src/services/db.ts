/**
 * "Banco de dados" simulado em localStorage — compartilhado entre abas do mesmo navegador,
 * o que permite simular dois clientes concorrendo pelo mesmo par (RN01 / CA08).
 * Para um backend real, substitua os serviços em src/services/* por chamadas HTTP (ESPECIFICACAO.md §17).
 */
import type {
  CheckoutSession,
  Cart,
  Order,
  Product,
  ProductHistoryEntry,
  Reservation,
  User,
} from '../types/domain';

export interface SessionRow {
  token: string;
  userId: string;
  expiresAt: number;
}

export interface SmsRow {
  userId: string;
  code: string;
  expiresAt: number;
  attempts: number;
  resends: number;
}

export interface NotificationRow {
  id: string;
  userId: string;
  message: string;
  tone: 'info' | 'warning' | 'error' | 'success';
  em: string;
}

export interface Settings {
  demoShortReservation: boolean;
  seedVersion: number;
  orderSeq: number;
}

export interface Tables {
  users: User[];
  products: Product[];
  history: ProductHistoryEntry[];
  reservations: Reservation[];
  carts: Cart[];
  orders: Order[];
  checkouts: CheckoutSession[];
  sessions: SessionRow[];
  loginAttempts: Record<string, number[]>;
  sms: SmsRow[];
  notifications: NotificationRow[];
  settings: Settings;
}

type TableName = keyof Tables;

const PREFIX = 'passoraro:';

const DEFAULTS: { [K in TableName]: () => Tables[K] } = {
  users: () => [],
  products: () => [],
  history: () => [],
  reservations: () => [],
  carts: () => [],
  orders: () => [],
  checkouts: () => [],
  sessions: () => [],
  loginAttempts: () => ({}),
  sms: () => [],
  notifications: () => [],
  settings: () => ({ demoShortReservation: false, seedVersion: 0, orderSeq: 0 }),
};

/** Armazenamento: localStorage no navegador, memória nos testes. */
interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
  keys(): string[];
}

function memoryKV(): KV {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    keys: () => [...m.keys()],
  };
}

function browserKV(): KV | null {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return null;
    const probe = `${PREFIX}probe`;
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return {
      getItem: (k) => ls.getItem(k),
      setItem: (k, v) => ls.setItem(k, v),
      removeItem: (k) => ls.removeItem(k),
      keys: () => Object.keys(ls),
    };
  } catch {
    return null;
  }
}

let kv: KV = browserKV() ?? memoryKV();

const listeners = new Set<(table: TableName) => void>();

function emit(table: TableName) {
  listeners.forEach((fn) => fn(table));
}

if (typeof window !== 'undefined') {
  // Mudanças feitas por outras abas.
  window.addEventListener('storage', (ev) => {
    if (ev.key?.startsWith(PREFIX)) emit(ev.key.slice(PREFIX.length) as TableName);
  });
}

export const db = {
  get<K extends TableName>(table: K): Tables[K] {
    const raw = kv.getItem(PREFIX + table);
    if (!raw) return DEFAULTS[table]();
    try {
      return JSON.parse(raw) as Tables[K];
    } catch {
      return DEFAULTS[table]();
    }
  },

  set<K extends TableName>(table: K, value: Tables[K]): void {
    try {
      kv.setItem(PREFIX + table, JSON.stringify(value));
    } catch (e) {
      throw new Error(`Falha ao gravar dados locais (${table}). O armazenamento do navegador pode estar cheio.`, {
        cause: e,
      });
    }
    emit(table);
  },

  update<K extends TableName>(table: K, fn: (current: Tables[K]) => Tables[K]): Tables[K] {
    const next = fn(db.get(table));
    db.set(table, next);
    return next;
  },

  subscribe(fn: (table: TableName) => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  clearAll(): void {
    kv.keys()
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => kv.removeItem(k));
    (Object.keys(DEFAULTS) as TableName[]).forEach(emit);
  },

  /** Somente testes. */
  useMemory(): void {
    kv = memoryKV();
  },
};

/**
 * Seção crítica entre abas (RNF10). Usa a Web Locks API quando disponível;
 * no backend real equivale a uma transação com bloqueio de linha.
 */
export async function withLock<T>(name: string, fn: () => T | Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (locks?.request) return locks.request(`${PREFIX}${name}`, async () => fn()) as Promise<T>;
  return fn();
}
