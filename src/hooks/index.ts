import { useCallback, useEffect, useRef, useState } from 'react';
import { db, type Tables } from '../services/db';
import { errorMessage } from '../services/api';

/** Incrementa quando alguma das tabelas muda (nesta ou em outra aba) — mantém telas ao vivo. */
export function useDbVersion(tables: (keyof Tables)[]): number {
  const [v, setV] = useState(0);
  const key = tables.join(',');
  useEffect(() => {
    const set = new Set(key.split(','));
    return db.subscribe((t) => {
      if (set.has(t)) setV((x) => x + 1);
    });
  }, [key]);
  return v;
}

/** Milissegundos restantes até `targetIso` (atualiza a cada segundo). */
export function useCountdown(targetIso?: string): number {
  const calc = useCallback(() => (targetIso ? Math.max(0, Date.parse(targetIso) - Date.now()) : 0), [targetIso]);
  const [ms, setMs] = useState(calc);
  useEffect(() => {
    setMs(calc());
    if (!targetIso) return;
    const t = setInterval(() => setMs(calc()), 1000);
    return () => clearInterval(t);
  }, [calc, targetIso]);
  return ms;
}

/** Carregamento assíncrono com estados de loading/erro e recarga por dependências. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | undefined; error: string | null; loading: boolean; reload: () => void; setData: (d: T) => void } {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fnRef
      .current()
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch((e) => alive && setError(errorMessage(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, loading, reload: () => setTick((t) => t + 1), setData };
}

/** Cronômetro crescente (RNF04 — meta de cadastro em 3 min). */
export function useStopwatch(): number {
  const start = useRef(Date.now());
  const [ms, setMs] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setMs(Date.now() - start.current), 1000);
    return () => clearInterval(t);
  }, []);
  return ms;
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Passo Raro` : 'Passo Raro — Calçados & Sneakers Raros';
  }, [title]);
}
