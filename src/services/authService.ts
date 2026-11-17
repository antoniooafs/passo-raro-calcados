import { CONFIG, MSG } from '../config';
import { hashPassword, randomSalt, randomToken, safeEqual } from '../lib/crypto';
import { onlyDigits } from '../lib/format';
import { uid } from '../lib/ids';
import { checkRate } from '../lib/rateLimiter';
import { hasErrors, isAdult, validateRegister, type RegisterInput } from '../lib/validators';
import type { PublicUser, Role, User } from '../types/domain';
import { ApiError, delay } from './api';
import { db } from './db';

/**
 * Token da sessão por aba (sessionStorage): cada aba pode ser um cliente diferente,
 * enquanto os dados da loja são compartilhados (localStorage).
 * Nunca há dados do usuário na URL (RNF05).
 */
const TOKEN_KEY = 'passoraro:token';
let memToken: string | null = null;

const tokenStore = {
  get(): string | null {
    try {
      return globalThis.sessionStorage?.getItem(TOKEN_KEY) ?? memToken;
    } catch {
      return memToken;
    }
  },
  set(t: string | null) {
    memToken = t;
    try {
      if (t) globalThis.sessionStorage?.setItem(TOKEN_KEY, t);
      else globalThis.sessionStorage?.removeItem(TOKEN_KEY);
    } catch {
      /* ambiente sem sessionStorage */
    }
  },
};

export function toPublic(u: User): PublicUser {
  const { passwordHash: _h, salt: _s, ...rest } = u;
  return rest;
}

function openSession(userId: string): void {
  const token = randomToken();
  const expiresAt = Date.now() + CONFIG.SESSION_HOURS * 3600_000;
  db.update('sessions', (rows) => [...rows.filter((r) => r.expiresAt > Date.now()), { token, userId, expiresAt }]);
  tokenStore.set(token);
}

/** Usuário da sessão atual (síncrono, usado internamente pelos serviços). */
export function sessionUser(): User | null {
  const token = tokenStore.get();
  if (!token) return null;
  const s = db.get('sessions').find((r) => r.token === token && r.expiresAt > Date.now());
  if (!s) return null;
  return db.get('users').find((u) => u.id === s.userId) ?? null;
}

/** Autorização verificada em cada serviço, não só nas rotas (§20). */
export function requireUser(roles?: Role[]): User {
  const u = sessionUser();
  if (!u) throw new ApiError('UNAUTHENTICATED', MSG.LOGIN_NECESSARIO);
  if (roles && !roles.includes(u.role)) throw new ApiError('FORBIDDEN', MSG.SEM_PERMISSAO);
  return u;
}

export function loginRetryIn(email: string): number {
  const key = email.trim().toLowerCase();
  const attempts = db.get('loginAttempts')[key] ?? [];
  const r = checkRate(attempts, Date.now(), CONFIG.LOGIN_MAX_ATTEMPTS, CONFIG.LOGIN_WINDOW_MS);
  return r.allowed ? 0 : r.retryInMs;
}

export const authService = {
  async me(): Promise<PublicUser | null> {
    const u = sessionUser();
    return u ? toPublic(u) : null;
  },

  /** UC02 — RNF06 (5 tentativas/min) e RNF07 (< 1 s). */
  async login(email: string, senha: string): Promise<{ user: PublicUser; ms: number }> {
    const t0 = performance.now();
    const key = email.trim().toLowerCase();
    const all = db.get('loginAttempts');
    const rate = checkRate(all[key] ?? [], Date.now(), CONFIG.LOGIN_MAX_ATTEMPTS, CONFIG.LOGIN_WINDOW_MS);
    if (!rate.allowed) {
      const s = Math.ceil(rate.retryInMs / 1000);
      throw new ApiError('RATE_LIMITED', MSG.LOGIN_BLOQUEADO(s), { retryInMs: rate.retryInMs });
    }
    db.set('loginAttempts', { ...all, [key]: rate.attempts });

    await delay(150);
    const user = db.get('users').find((u) => u.email === key);
    // Calcula o hash mesmo quando o e-mail não existe, para não revelar sua existência pelo tempo de resposta.
    const hash = await hashPassword(senha, user?.salt ?? 'x');
    if (!user || !safeEqual(hash, user.passwordHash)) throw new ApiError('UNAUTHENTICATED', MSG.LOGIN_INVALIDO);

    // Login bem-sucedido zera o contador.
    db.update('loginAttempts', (a) => {
      const { [key]: _, ...rest } = a;
      return rest;
    });
    openSession(user.id);
    const ms = Math.round(performance.now() - t0);
    if (ms > CONFIG.AUTH_TARGET_MS) console.warn(`[RNF07] Autenticação levou ${ms} ms (meta < 1000 ms).`);
    else console.info(`[RNF07] Autenticação concluída em ${ms} ms.`);
    return { user: toPublic(user), ms };
  },

  /** UC03 — cadastro com validação de CPF, idade (RE01) e unicidade. */
  async register(input: RegisterInput): Promise<PublicUser> {
    await delay();
    const errors = validateRegister(input);
    if (hasErrors(errors)) throw new ApiError('VALIDATION', 'Verifique os campos destacados.', { errors });
    if (!isAdult(input.dataNascimento)) throw new ApiError('UNDERAGE', MSG.MENOR);

    const email = input.email.trim().toLowerCase();
    const cpf = onlyDigits(input.cpf);
    const users = db.get('users');
    if (users.some((u) => u.email === email))
      throw new ApiError('VALIDATION', 'Já existe uma conta com este e-mail.', { errors: { email: 'E-mail já cadastrado.' } });
    if (users.some((u) => u.cpf === cpf))
      throw new ApiError('VALIDATION', 'Já existe uma conta com este CPF.', { errors: { cpf: 'CPF já cadastrado.' } });

    const salt = randomSalt();
    const user: User = {
      id: uid('usr'),
      nome: input.nome.trim(),
      email,
      cpf,
      dataNascimento: input.dataNascimento,
      telefone: onlyDigits(input.telefone),
      role: 'cliente',
      salt,
      passwordHash: await hashPassword(input.senha, salt),
      verificacao: { status: 'pendente_sms' },
      criadoEm: new Date().toISOString(),
    };
    db.set('users', [...users, user]);
    openSession(user.id);
    return toPublic(user);
  },

  async logout(): Promise<void> {
    const token = tokenStore.get();
    db.update('sessions', (rows) => rows.filter((r) => r.token !== token));
    tokenStore.set(null);
  },

  /** Usado pelo seed — não exposto às telas. */
  async createUserRaw(data: Omit<User, 'id' | 'passwordHash' | 'salt' | 'criadoEm'> & { senha: string }): Promise<User> {
    const salt = randomSalt();
    const { senha, ...rest } = data;
    return {
      ...rest,
      id: uid('usr'),
      salt,
      passwordHash: await hashPassword(senha, salt),
      criadoEm: new Date().toISOString(),
    };
  },
};
