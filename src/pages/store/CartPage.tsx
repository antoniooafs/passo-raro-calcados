import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ProductImage, ReservationTimer, WearBadge } from '../../components/product';
import { Alert, Button, ButtonLink, EmptyState, Icon, PageLoader } from '../../components/ui';
import { CONFIG, MSG } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks';
import { money } from '../../lib/format';
import { intent } from '../../lib/intent';
import { errorMessage } from '../../services/api';

export function OrderSummary({ subtotal, frete, total, children }: { subtotal: number; frete: number; total: number; children?: React.ReactNode }) {
  return (
    <div className="card space-y-3 p-5">
      <h2 className="font-bold">Resumo</h2>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-zinc-600">Subtotal</dt>
          <dd className="font-medium">{money(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-zinc-600">Frete</dt>
          <dd className="font-medium">{frete === 0 ? <span className="text-emerald-600">Grátis</span> : money(frete)}</dd>
        </div>
        {frete > 0 && <p className="text-xs text-zinc-500">Frete grátis a partir de {money(CONFIG.FREE_SHIPPING_FROM)}.</p>}
        <div className="flex justify-between border-t border-zinc-100 pt-3 text-base">
          <dt className="font-bold">Total</dt>
          <dd className="font-display text-xl font-black">{money(total)}</dd>
        </div>
      </dl>
      {children}
    </div>
  );
}

export function CartPage() {
  useDocumentTitle('Carrinho');
  const { user } = useAuth();
  const { cart, setQuantity, remove } = useCart();
  const toast = useToast();
  const nav = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);

  if (!cart) return <PageLoader />;

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const blocked = cart.lines.some((l) => l.availability !== 'disponivel' && l.availability !== 'reservado_por_voce');

  const checkout = () => {
    if (user?.verificacao.status !== 'verificado') {
      intent.setReturnTo('/checkout');
      toast.warning(MSG.VERIFICACAO);
      return nav('/verificacao');
    }
    nav('/checkout');
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <h1 className="heading text-3xl">Carrinho</h1>
      {cart.lines.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon="cart" title="Seu carrinho está vazio" action={<ButtonLink to="/">Explorar o catálogo</ButtonLink>}>
            Itens colecionáveis ficam reservados para você por 15 minutos assim que entram no carrinho.
          </EmptyState>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <ul className="space-y-4">
            {cart.lines.map((l) => {
              const p = l.product;
              const key = `${p.id}-${l.item.tamanho}`;
              const unique = p.kind === 'colecionavel';
              return (
                <li key={key} className="card flex gap-4 p-4">
                  <Link to={`/produto/${p.id}`} className="shrink-0">
                    <ProductImage src={p.fotos[0]?.src} alt={p.nome} className="size-24 rounded-xl sm:size-28" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-500 uppercase">{p.marca}</p>
                        <Link to={`/produto/${p.id}`} className="line-clamp-2 font-semibold hover:underline">
                          {p.nome}
                        </Link>
                        <p className="text-sm text-zinc-500">Tamanho {l.item.tamanho}</p>
                      </div>
                      <p className="shrink-0 font-bold">{money(l.total)}</p>
                    </div>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                      {unique ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {p.grauDesgaste && <WearBadge grade={p.grauDesgaste} />}
                          {l.reservation ? <ReservationTimer expiraEm={l.reservation.expiraEm} compact /> : <span className="text-xs font-medium text-amber-700">Sem reserva ativa — será reservado ao finalizar</span>}
                        </div>
                      ) : (
                        <div className="flex items-center rounded-xl border border-zinc-300">
                          <button className="p-2 disabled:opacity-30" disabled={!!busy} onClick={() => run(key, () => setQuantity(p.id, l.item.tamanho, l.item.quantidade - 1))} aria-label="Diminuir">
                            <Icon name="minus" className="size-4" />
                          </button>
                          <span className="w-8 text-center text-sm font-semibold tabular-nums">{l.item.quantidade}</span>
                          <button className="p-2 disabled:opacity-30" disabled={!!busy || l.item.quantidade >= l.disponivelNoTamanho} onClick={() => run(key, () => setQuantity(p.id, l.item.tamanho, l.item.quantidade + 1))} aria-label="Aumentar">
                            <Icon name="plus" className="size-4" />
                          </button>
                        </div>
                      )}
                      <Button variant="ghost" size="sm" loading={busy === `rm-${key}`} onClick={() => run(`rm-${key}`, () => remove(p.id, l.item.tamanho))}>
                        <Icon name="trash" className="size-4" /> Remover
                      </Button>
                    </div>
                    {l.availability !== 'disponivel' && l.availability !== 'reservado_por_voce' && <Alert tone="error">{l.availability === 'reservado' ? MSG.CONFLITO : MSG.INDISPONIVEL}</Alert>}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            {cart.earliestExpiry && <ReservationTimer expiraEm={cart.earliestExpiry} />}
            <OrderSummary subtotal={cart.subtotal} frete={cart.frete} total={cart.total}>
              <Button size="lg" block variant="brand" onClick={checkout} disabled={blocked}>
                Finalizar Pedido
              </Button>
              {blocked && <p className="text-xs text-rose-600">Remova os itens indisponíveis para continuar.</p>}
              {user?.verificacao.status !== 'verificado' && (
                <p className="flex items-start gap-2 text-xs text-amber-700">
                  <Icon name="shield" className="size-4 shrink-0" /> {MSG.VERIFICACAO}
                </p>
              )}
            </OrderSummary>
            <ButtonLink to="/" variant="ghost" className="w-full">
              Continuar comprando
            </ButtonLink>
          </div>
        </div>
      )}
    </div>
  );
}
