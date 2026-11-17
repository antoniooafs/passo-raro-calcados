import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authService } from '../services/authService';
import { db } from '../services/db';
import type { RegisterInput } from '../lib/validators';
import type { PublicUser, Role } from '../types/domain';

interface AuthApi {
  user: PublicUser | null;
  ready: boolean;
  login: (email: string, senha: string) => Promise<{ user: PublicUser; ms: number }>;
  register: (input: RegisterInput) => Promise<PublicUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
  isStaff: boolean;
}

const Ctx = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    setUser(await authService.me());
  }, []);

  useEffect(() => {
    refresh().finally(() => setReady(true));
    // Mudanças de usuário (ex.: verificação concluída) ou de sessões (reset de dados).
    return db.subscribe((t) => {
      if (t === 'users' || t === 'sessions') void refresh();
    });
  }, [refresh]);

  const api = useMemo<AuthApi>(
    () => ({
      user,
      ready,
      refresh,
      login: async (email, senha) => {
        const r = await authService.login(email, senha);
        setUser(r.user);
        return r;
      },
      register: async (input) => {
        const u = await authService.register(input);
        setUser(u);
        return u;
      },
      logout: async () => {
        await authService.logout();
        setUser(null);
      },
      hasRole: (...roles) => !!user && roles.includes(user.role),
      isStaff: !!user && user.role !== 'cliente',
    }),
    [user, ready, refresh],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth fora do AuthProvider');
  return c;
}
