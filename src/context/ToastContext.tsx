import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Icon, cx } from '../components/ui';
import { uid } from '../lib/ids';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

interface Toast {
  id: string;
  tone: ToastTone;
  title?: string;
  message: string;
  duration: number;
}

interface ToastApi {
  push: (t: { tone?: ToastTone; title?: string; message: string; duration?: number }) => void;
  success: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  warning: (message: string, title?: string) => void;
  info: (message: string, title?: string) => void;
}

const Ctx = createContext<ToastApi | null>(null);

const STYLE: Record<ToastTone, { box: string; icon: 'check' | 'alert' | 'clock' | 'sparkles' }> = {
  success: { box: 'border-emerald-200 bg-white', icon: 'check' },
  error: { box: 'border-rose-200 bg-white', icon: 'alert' },
  warning: { box: 'border-amber-200 bg-white', icon: 'clock' },
  info: { box: 'border-zinc-200 bg-white', icon: 'sparkles' },
};
const ICON_COLOR: Record<ToastTone, string> = {
  success: 'bg-emerald-100 text-emerald-700',
  error: 'bg-rose-100 text-rose-700',
  warning: 'bg-amber-100 text-amber-700',
  info: 'bg-zinc-100 text-zinc-700',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback<ToastApi['push']>(
    ({ tone = 'info', title, message, duration }) => {
      const t: Toast = { id: uid(), tone, title, message, duration: duration ?? (tone === 'error' || tone === 'warning' ? 8000 : 4500) };
      setToasts((list) => [...list.slice(-3), t]);
      setTimeout(() => dismiss(t.id), t.duration);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      push,
      success: (message, title) => push({ tone: 'success', message, title }),
      error: (message, title) => push({ tone: 'error', message, title }),
      warning: (message, title) => push({ tone: 'warning', message, title }),
      info: (message, title) => push({ tone: 'info', message, title }),
    }),
    [push],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cx('animate-toast pointer-events-auto flex w-full max-w-sm gap-3 rounded-2xl border p-4 shadow-lg', STYLE[t.tone].box)}>
            <div className={cx('h-fit rounded-xl p-1.5', ICON_COLOR[t.tone])}>
              <Icon name={STYLE[t.tone].icon} className="size-4" />
            </div>
            <div className="min-w-0 flex-1 text-sm">
              {t.title && <p className="font-semibold text-zinc-900">{t.title}</p>}
              <p className="text-zinc-600">{t.message}</p>
            </div>
            <button onClick={() => dismiss(t.id)} className="h-fit rounded-lg p-1 text-zinc-400 hover:bg-zinc-100" aria-label="Fechar aviso">
              <Icon name="x" className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('useToast fora do ToastProvider');
  return c;
}
