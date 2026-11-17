/**
 * Hash de senha com salt (SHA-256 iterado via Web Crypto).
 * Em produção o backend deve usar argon2id/bcrypt — ESPECIFICACAO.md §20.
 */
const toHex = (buf: ArrayBuffer | Uint8Array) =>
  Array.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf), (x) => x.toString(16).padStart(2, '0')).join('');

export function randomSalt(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return toHex(b);
}

export function randomToken(): string {
  const b = new Uint8Array(16); // 128 bits
  crypto.getRandomValues(b);
  return toHex(b);
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  let buf: ArrayBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${password}`));
  for (let i = 0; i < 200; i++) buf = await crypto.subtle.digest('SHA-256', buf);
  return toHex(buf);
}

/** Comparação em tempo constante. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
