import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Logo } from '../../components/layout';
import { Alert, Button, Icon, Input } from '../../components/ui';
import { MSG } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useCountdown, useDocumentTitle } from '../../hooks';
import { intent } from '../../lib/intent';
import { ApiError, errorMessage } from '../../services/api';
import { loginRetryIn } from '../../services/authService';

const DEMO = [
  { label: 'Cliente', email: 'cliente@passoraro.com', senha: 'Cliente@123' },
  { label: 'Cliente 2', email: 'cliente2@passoraro.com', senha: 'Cliente@123' },
  { label: 'Não verificado', email: 'novo@passoraro.com', senha: 'Cliente@123' },
  { label: 'Funcionário', email: 'funcionario@passoraro.com', senha: 'Func@1234' },
  { label: 'Admin', email: 'admin@passoraro.com', senha: 'Admin@123' },
];

export function AuthShell({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-zinc-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 opacity-40" style={{ background: 'radial-gradient(70% 60% at 20% 90%, #f97316 0%, transparent 60%)' }} />
        <div className="relative">
          <Logo dark />
        </div>
        <div className="relative space-y-6">
          <h2 className="font-display text-4xl leading-tight font-black">
            Compra protegida
            <br />
            para pares raros.
          </h2>
          <ul className="space-y-3 text-zinc-300">
            {[
              ['lock', 'Reserva exclusiva de 15 minutos para peças únicas'],
              ['shield', 'Identidade verificada por SMS e documento oficial'],
              ['eye', 'Fotos obrigatórias de palmilha, solado e lateral'],
            ].map(([i, t]) => (
              <li key={t} className="flex items-center gap-3">
                <span className="rounded-lg bg-white/10 p-1.5">
                  <Icon name={i as 'lock'} className="size-4" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-zinc-500">Vendas permitidas somente para maiores de 18 anos.</p>
      </div>
      <div className="flex items-center justify-center bg-white px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="heading text-3xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-zinc-600">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  useDocumentTitle('Entrar');
  const { user, login } = useAuth();
  const { add } = useCart();
  const toast = useToast();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockedUntil, setBlockedUntil] = useState<string | undefined>();
  const blockMs = useCountdown(blockedUntil);
  const blocked = blockMs > 0;

  useEffect(() => {
    const ms = email ? loginRetryIn(email) : 0;
    setBlockedUntil(ms > 0 ? new Date(Date.now() + ms).toISOString() : undefined);
  }, [email]);

  useEffect(() => {
    if (blockedUntil && !blocked) setError(null);
  }, [blocked, blockedUntil]);

  if (user && !busy) return <Navigate to={user.role === 'cliente' ? '/' : '/admin'} replace />;

  const afterLogin = async (role: string) => {
    const returnTo = intent.takeReturnTo();
    if (role !== 'cliente') {
      intent.takePurchase();
      return nav(returnTo?.startsWith('/admin') ? returnTo : '/admin', { replace: true });
    }
    // UC02 alternativa: o produto é inserido automaticamente no carrinho.
    const pending = intent.takePurchase();
    if (pending) {
      try {
        await add(pending.productId, pending.tamanho, pending.quantidade);
        toast.success('Produto adicionado ao seu carrinho.', 'Tudo certo');
        return nav(pending.buyNow ? '/carrinho' : `/produto/${pending.productId}`, { replace: true });
      } catch (e) {
        toast.warning(errorMessage(e));
        return nav(`/produto/${pending.productId}`, { replace: true });
      }
    }
    nav(returnTo && returnTo !== '/login' ? returnTo : '/', { replace: true });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (blocked) return;
    setError(null);
    setBusy(true);
    try {
      const { user: u, ms } = await login(email, senha);
      toast.success(`Sessão aberta em ${ms} ms.`, `Olá, ${u.nome.split(' ')[0]}!`);
      await afterLogin(u.role);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'RATE_LIMITED') {
        setBlockedUntil(new Date(Date.now() + Number(err.details?.retryInMs ?? 60_000)).toISOString());
      }
      setError(errorMessage(err));
      // Só libera em caso de erro: no sucesso a navegação de afterLogin deve prevalecer
      // sobre o <Navigate> do topo da página.
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Entrar"
      subtitle={
        <>
          Não tem conta?{' '}
          <Link to="/cadastro" className="font-semibold text-brand-600 hover:underline">
            Cadastre-se
          </Link>{' '}
          · <Link to="/" className="hover:underline">Voltar ao catálogo</Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {blocked ? (
          <Alert tone="error" title="Acesso temporariamente bloqueado">
            {MSG.LOGIN_BLOQUEADO(Math.ceil(blockMs / 1000))}
          </Alert>
        ) : (
          error && <Alert tone="error">{error}</Alert>
        )}
        <Input label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <div className="relative">
          <Input label="Senha" type={show ? 'text' : 'password'} autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required className="pr-11" />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-[34px] right-2 rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100" aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}>
            <Icon name={show ? 'eyeOff' : 'eye'} className="size-4" />
          </button>
        </div>
        <Button type="submit" size="lg" block loading={busy} disabled={blocked || !email || !senha}>
          Entrar
        </Button>
        <p className="text-center text-xs text-zinc-500">Por segurança, são permitidas no máximo 5 tentativas por minuto.</p>
      </form>

      <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 p-4">
        <p className="mb-3 text-xs font-semibold tracking-wide text-zinc-500 uppercase">Contas de demonstração</p>
        <div className="flex flex-wrap gap-2">
          {DEMO.map((d) => (
            <button
              key={d.email}
              type="button"
              className="chip text-xs"
              onClick={() => {
                setEmail(d.email);
                setSenha(d.senha);
              }}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}
