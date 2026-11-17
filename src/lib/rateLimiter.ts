/**
 * Janela deslizante — RNF06 (máx. 5 tentativas de login por minuto).
 * Função pura: recebe e devolve a lista de timestamps (facilita teste e persistência).
 */
export interface RateCheck {
  allowed: boolean;
  retryInMs: number;
  attempts: number[];
}

export function checkRate(attempts: number[], now: number, max: number, windowMs: number): RateCheck {
  const recent = attempts.filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    return { allowed: false, retryInMs: windowMs - (now - recent[0]), attempts: recent };
  }
  return { allowed: true, retryInMs: 0, attempts: [...recent, now] };
}
