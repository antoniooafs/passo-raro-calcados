import { CONFIG } from '../config';

export type ErrorCode =
  | 'VALIDATION'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RESERVATION_CONFLICT'
  | 'RESERVATION_EXPIRED'
  | 'OUT_OF_STOCK'
  | 'RATE_LIMITED'
  | 'IDENTITY_REQUIRED'
  | 'UNDERAGE'
  | 'CONSENT_REQUIRED'
  | 'PAYMENT_DECLINED'
  | 'CONFLICT';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION: 422,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  RESERVATION_CONFLICT: 409,
  RESERVATION_EXPIRED: 410,
  OUT_OF_STOCK: 409,
  RATE_LIMITED: 429,
  IDENTITY_REQUIRED: 403,
  UNDERAGE: 403,
  CONSENT_REQUIRED: 422,
  PAYMENT_DECLINED: 402,
  CONFLICT: 409,
};

/** Erro tipado com o mesmo formato do contrato REST (§17). */
export class ApiError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.status = STATUS[code];
  }
}

let latencyEnabled = true;
export const setLatency = (on: boolean) => {
  latencyEnabled = on;
};

/** Simula a latência da rede. */
export function delay(ms?: number): Promise<void> {
  if (!latencyEnabled) return Promise.resolve();
  const d = ms ?? CONFIG.LATENCY.min + Math.random() * (CONFIG.LATENCY.max - CONFIG.LATENCY.min);
  return new Promise((r) => setTimeout(r, d));
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError || e instanceof Error) return e.message;
  return 'Ocorreu um erro inesperado.';
}
