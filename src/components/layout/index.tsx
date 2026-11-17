import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { VERIFICATION_LABEL } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { intent } from '../../lib/intent';
import { ReservationTimer } from '../product';
import { Button, ButtonLink, Icon, cx, type IconName } from '../ui';

export function Logo({ dark }: { dark?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="Passo Raro — início">
      <svg viewBox="0 0 64 64" className="size-9 shrink-0" aria-hidden>
        <rect width="64" height="64" rx="16" fill={dark ? '#fff' : '#18181b'} />
        <path d="M10 40c8 0 14-4 18-12l6 4c4 3 10 4 16 4 3 0 5 2 5 5v3H10z" fill="#f97316" />
      </svg>
      <span className={cx('font-display text-xl leading-none font-black tracking-tight', dark ? 'text-white' : 'text-zinc-900')}>
        Passo<span className="text-brand-500">Raro</span>
      </span>
    </Link>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  if (!user) return null;
  const items: { to: string; label: string; icon: IconName }[] =
    user.role === 'cliente'
      ? [
          { to: '/meus-pedidos', label: 'Meus pedidos', icon: 'box' },
          { to: '/verificacao', label: 'Verificação de identidade', icon: 'shield' },
        ]
      : [{ to: '/admin', label: 'Painel administrativo', icon: 'dashboard' }];
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-zinc-100" aria-expanded={open}>
        <span className="flex size-8 items-center justify-center rounded-full bg-zinc-900 text-sm font-bold text-white">{user.nome[0]}</span>
        <span className="hidden text-left text-sm leading-tight lg:block">
          <span className="block font-semibold">{user.nome.split(' ')[0]}</span>
          <span className="block text-xs text-zinc-500 capitalize">{user.role}</span>
        </span>
      </button>
      {open && (
        <div className="animate-toast absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
          <div className="border-b border-zinc-100 px-4 py-3">
            <p className="truncate text-sm font-semibold">{user.nome}</p>
            <p className="truncate text-xs text-zinc-500">{user.email}</p>
          </div>
          {items.map((i) => (
            <Link key={i.to} to={i.to} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-zinc-50">
              <Icon name={i.icon} className="size-4 text-zinc-500" /> {i.label}
            </Link>
          ))}
          <button
            onClick={async () => {
              setOpen(false);
              await logout();
              nav('/');
            }}
            className="flex w-full items-center gap-3 border-t border-zinc-100 px-4 py-2.5 text-left text-sm text-rose-600 hover:bg-rose-50"
          >
            <Icon name="logout" className="size-4" /> Sair
          </button>
        </div>
      )}
    </div>
  );
}

function SearchBox({ className }: { className?: string }) {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const loc = useLocation();
  const [q, setQ] = useState(params.get('q') ?? '');
  useEffect(() => {
    if (loc.pathname === '/') setQ(params.get('q') ?? '');
  }, [params, loc.pathname]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(loc.pathname === '/' ? params : undefined);
    if (q.trim()) next.set('q', q.trim());
    else next.delete('q');
    nav({ pathname: '/', search: next.toString() });
  };
  return (
    <form onSubmit={submit} className={cx('relative', className)} role="search">
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar modelo, marca ou linha…" className="input rounded-full bg-zinc-100 pl-10 focus:bg-white" aria-label="Buscar produtos" />
    </form>
  );
}

function Header() {
  const { user, isStaff } = useAuth();
  const { count, cart } = useCart();
  const loc = useLocation();
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-4">
        <Logo />
        <SearchBox className="mx-auto hidden w-full max-w-md md:block" />
        <nav className="ml-auto flex items-center gap-1 md:ml-0">
          {isStaff && (
            <ButtonLink to="/admin" variant="ghost" size="sm">
              <Icon name="dashboard" className="size-4" /> Painel
            </ButtonLink>
          )}
          {!isStaff && (
            <Link to="/carrinho" className="relative flex items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-zinc-100" aria-label={`Carrinho com ${count} itens`}>
              <Icon name="cart" />
              {count > 0 && <span className="absolute -top-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold text-white">{count}</span>}
              {cart?.earliestExpiry && (
                <span className="hidden sm:block">
                  <ReservationTimer expiraEm={cart.earliestExpiry} compact />
                </span>
              )}
            </Link>
          )}
          {user ? (
            <UserMenu />
          ) : (
            <ButtonLink to="/login" size="sm" variant="primary" className="ml-1" onClick={() => intent.setReturnTo(loc.pathname + loc.search)}>
              <Icon name="user" className="size-4" /> Entrar
            </ButtonLink>
          )}
        </nav>
      </div>
      <div className="container-page pb-3 md:hidden">
        <SearchBox />
      </div>
    </header>
  );
}

function VerificationBanner() {
  const { user } = useAuth();
  const loc = useLocation();
  if (!user || user.role !== 'cliente' || user.verificacao.status === 'verificado' || loc.pathname === '/verificacao') return null;
  return (
    <div className="border-b border-amber-200 bg-amber-50">
      <div className="container-page flex flex-wrap items-center justify-between gap-2 py-2 text-sm text-amber-900">
        <span className="flex items-center gap-2">
          <Icon name="shield" className="size-4" />
          Verificação de identidade: <strong>{VERIFICATION_LABEL[user.verificacao.status]}</strong>. Necessária para finalizar compras.
        </span>
        <Link to="/verificacao" className="font-semibold underline underline-offset-2">
          Concluir agora
        </Link>
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-20 border-t border-zinc-200 bg-zinc-950 text-zinc-400">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo dark />
          <p className="text-sm">Calçados novos e sneakers colecionáveis com histórico de cada par, escala de desgaste padronizada e compra protegida.</p>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold text-white">Compra segura</p>
          <ul className="space-y-2">
            <li>Reserva exclusiva de 15 min para peças únicas</li>
            <li>Fotos obrigatórias de palmilha, solado e lateral</li>
            <li>Identidade verificada por SMS e documento</li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold text-white">Escala de desgaste</p>
          <ul className="space-y-2">
            <li>DS · Deadstock</li>
            <li>VNDS · Very Near Deadstock</li>
            <li>9/10 → 6/10 · Usado</li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold text-white">Projeto acadêmico</p>
          <p>Engenharia de Software — UNIFEI. Vendas somente para maiores de 18 anos.</p>
        </div>
      </div>
      <div className="border-t border-zinc-800 py-4 text-center text-xs">© {new Date().getFullYear()} Passo Raro · Protótipo frontend com backend simulado</div>
    </footer>
  );
}

export function StoreLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <VerificationBanner />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

// ---------------------------------------------------------------- Admin
const ADMIN_NAV: { to: string; label: string; icon: IconName; roles: ('admin' | 'funcionario')[]; end?: boolean }[] = [
  { to: '/admin', label: 'Visão geral', icon: 'dashboard', roles: ['admin', 'funcionario'], end: true },
  { to: '/admin/produtos', label: 'Produtos e estoque', icon: 'tag', roles: ['admin', 'funcionario'] },
  { to: '/admin/produtos/novo', label: 'Cadastrar calçado', icon: 'plus', roles: ['admin'] },
  { to: '/admin/pedidos', label: 'Pedidos', icon: 'truck', roles: ['admin', 'funcionario'] },
  { to: '/admin/usuarios', label: 'Usuários', icon: 'users', roles: ['admin'] },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  const items = ADMIN_NAV.filter((i) => user && i.roles.includes(user.role as 'admin'));
  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-5 py-5">
        <Logo dark />
        <p className="mt-2 text-xs font-semibold tracking-widest text-zinc-500 uppercase">{user?.role === 'admin' ? 'Administração' : 'Operação'}</p>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end ?? i.to === '/admin/produtos'} className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition', isActive ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-white')}>
            <Icon name={i.icon} className="size-4" /> {i.label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <Link to="/" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-400 hover:bg-white/5 hover:text-white">
          <Icon name="eye" className="size-4" /> Ver loja
        </Link>
        <button
          onClick={async () => {
            await logout();
            nav('/');
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-400 hover:bg-white/5 hover:text-white"
        >
          <Icon name="logout" className="size-4" /> Sair ({user?.nome.split(' ')[0]})
        </button>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen bg-zinc-100 lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-zinc-950 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-zinc-950/50" />
          <aside className="absolute inset-y-0 left-0 w-64 bg-zinc-950" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-zinc-200 bg-white px-4 lg:hidden">
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)} aria-label="Abrir menu">
          <Icon name="menu" />
        </Button>
        <Logo />
      </div>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}

export function AdminPageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="heading text-2xl sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
