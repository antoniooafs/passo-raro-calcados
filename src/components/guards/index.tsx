import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { intent } from '../../lib/intent';
import type { Role } from '../../types/domain';
import { ButtonLink, Icon, PageLoader } from '../ui';

/** Exige sessão. A rota de retorno vai para sessionStorage, nunca para a URL (RNF05). */
export function RequireAuth({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <PageLoader />;
  if (!user) {
    intent.setReturnTo(loc.pathname + loc.search);
    return <Navigate to="/login" replace />;
  }
  if (roles && !roles.includes(user.role)) return <Forbidden />;
  return <>{children}</>;
}

/** RNF01 — cliente nunca acessa telas administrativas. */
export function Forbidden() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <div className="mb-4 rounded-2xl bg-rose-100 p-4 text-rose-700">
        <Icon name="lock" className="size-8" />
      </div>
      <p className="font-mono text-sm font-semibold text-rose-600">403</p>
      <h1 className="heading mt-1 text-3xl">Acesso restrito</h1>
      <p className="mt-2 max-w-md text-zinc-600">Seu perfil não tem permissão para acessar esta área.</p>
      <ButtonLink to="/" className="mt-6">
        Voltar ao catálogo
      </ButtonLink>
    </div>
  );
}
