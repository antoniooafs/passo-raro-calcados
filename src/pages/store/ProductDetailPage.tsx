import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AvailabilityBadge, ConditionPanel, Gallery, KindBadge, ProductCard, ReservationTimer } from '../../components/product';
import { Alert, Button, ButtonLink, EmptyState, Icon, PageLoader, cx } from '../../components/ui';
import { MSG, SHAPE_LABEL } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useAsync, useCountdown, useDbVersion, useDocumentTitle } from '../../hooks';
import { formatCountdown, formatDate, money } from '../../lib/format';
import { intent } from '../../lib/intent';
import { ApiError, errorMessage } from '../../services/api';
import { productService } from '../../services/productService';

function ConflictAlert({ until }: { until?: string }) {
  const ms = useCountdown(until);
  return (
    <Alert tone="warning" title="Calçado reservado">
      {MSG.CONFLITO}
      {until && ms > 0 && <span className="mt-1 block font-mono text-xs">A reserva atual termina em até {formatCountdown(ms)}.</span>}
    </Alert>
  );
}

export function ProductDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { user, isStaff } = useAuth();
  const { add } = useCart();
  const live = useDbVersion(['products', 'reservations']);
  const { data: item, loading, error } = useAsync(() => productService.get(id), [id, live, user?.id]);
  const { data: related } = useAsync(() => (item ? productService.related(item.product) : Promise.resolve([])), [item?.product.id]);
  const [size, setSize] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState<'add' | 'buy' | null>(null);
  const [conflict, setConflict] = useState<string | undefined | null>(null);

  useDocumentTitle(item?.product.nome ?? 'Produto');

  useEffect(() => {
    if (!item) return;
    const p = item.product;
    if (p.kind === 'colecionavel') setSize(p.tamanhos[0]?.tamanho ?? null);
    else setSize((s) => (s && p.tamanhos.some((t) => t.tamanho === s && t.quantidade > 0) ? s : null));
  }, [item]);

  useEffect(() => {
    if (item?.availability === 'disponivel' || item?.availability === 'reservado_por_voce') setConflict(null);
    else if (item?.availability === 'reservado') setConflict(item.reservedUntil);
  }, [item?.availability, item?.reservedUntil]);

  if (loading && !item) return <PageLoader />;
  if (error || !item)
    return (
      <div className="container-page py-16">
        <EmptyState icon="search" title="Produto não encontrado" action={<ButtonLink to="/">Voltar ao catálogo</ButtonLink>}>
          {error}
        </EmptyState>
      </div>
    );

  const p = item.product;
  const unique = p.kind === 'colecionavel';
  const stockForSize = p.tamanhos.find((t) => t.tamanho === size)?.quantidade ?? 0;
  const purchasable = item.availability === 'disponivel' || item.availability === 'reservado_por_voce';

  const act = async (buyNow: boolean) => {
    if (size == null) return toast.warning('Selecione um tamanho.');
    // RF02/RF15 — visitante é levado ao login; a intenção é retomada depois.
    if (!user) {
      intent.setPurchase({ productId: p.id, tamanho: size, quantidade: qty, buyNow });
      intent.setReturnTo(`/produto/${p.id}`);
      toast.info(MSG.LOGIN_NECESSARIO);
      return nav('/login');
    }
    setBusy(buyNow ? 'buy' : 'add');
    try {
      await add(p.id, size, qty);
      if (buyNow) nav('/carrinho');
      else toast.success(unique ? 'Peça reservada para você por 15 minutos.' : 'Produto adicionado ao carrinho.', 'No carrinho');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'RESERVATION_CONFLICT') setConflict((e.details?.expiraEm as string) ?? undefined);
      else toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="container-page py-6 sm:py-10">
      <nav className="mb-6 flex items-center gap-1.5 text-sm text-zinc-500" aria-label="Trilha">
        <Link to="/" className="hover:text-zinc-900">
          Catálogo
        </Link>
        <Icon name="chevronRight" className="size-3.5" />
        <Link to={`/?marca=${encodeURIComponent(p.marca)}`} className="hover:text-zinc-900">
          {p.marca}
        </Link>
        <Icon name="chevronRight" className="size-3.5" />
        <span className="truncate text-zinc-900">{p.nome}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
        <Gallery photos={p.fotos} alt={p.nome} />

        <div className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <KindBadge kind={p.kind} />
              <AvailabilityBadge availability={item.availability} />
            </div>
            <p className="mt-4 text-sm font-semibold tracking-wide text-zinc-500 uppercase">
              {p.marca} · {p.linha}
            </p>
            <h1 className="heading mt-1 text-3xl sm:text-4xl">{p.nome}</h1>
            <p className="font-display mt-3 text-3xl font-black">{money(p.preco)}</p>
            <p className="text-sm text-zinc-500">em até 10x sem juros · frete grátis acima de R$ 1.000</p>
          </div>

          {item.availability === 'reservado_por_voce' && <ReservationTimer expiraEm={item.reservedUntil} />}
          {conflict !== null && item.availability !== 'reservado_por_voce' && <ConflictAlert until={conflict} />}
          {(item.availability === 'vendido' || item.availability === 'esgotado') && <Alert tone="error" title="Indisponível">{MSG.INDISPONIVEL}</Alert>}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">Tamanho (BR)</p>
              <p className="text-xs text-zinc-500">{SHAPE_LABEL[p.tamanhoForma]}</p>
            </div>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
              {p.tamanhos.map((t) => {
                const disabled = t.quantidade <= 0 && !unique;
                return (
                  <button
                    key={t.tamanho}
                    disabled={disabled || unique}
                    onClick={() => {
                      setSize(t.tamanho);
                      setQty(1);
                    }}
                    className={cx(
                      'relative rounded-xl border py-3 text-sm font-semibold transition',
                      size === t.tamanho ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-300 bg-white hover:border-zinc-600',
                      disabled && 'cursor-not-allowed border-dashed text-zinc-300 line-through hover:border-zinc-300',
                      unique && 'cursor-default',
                    )}
                    aria-pressed={size === t.tamanho}
                  >
                    {t.tamanho}
                  </button>
                );
              })}
            </div>
            {!unique && size != null && stockForSize <= 3 && <p className="mt-2 text-xs font-medium text-amber-700">Últimas {stockForSize} unidade(s) neste tamanho.</p>}
            {unique && <p className="mt-2 text-xs text-zinc-500">Peça única — tamanho fixo.</p>}
          </div>

          {!unique && (
            <div className="flex items-center gap-3">
              <p className="text-sm font-semibold">Quantidade</p>
              <div className="flex items-center rounded-xl border border-zinc-300">
                <button className="p-2.5 disabled:opacity-30" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Diminuir">
                  <Icon name="minus" className="size-4" />
                </button>
                <span className="w-8 text-center font-semibold tabular-nums">{qty}</span>
                <button className="p-2.5 disabled:opacity-30" onClick={() => setQty((q) => Math.min(stockForSize || 1, q + 1))} disabled={!size || qty >= stockForSize} aria-label="Aumentar">
                  <Icon name="plus" className="size-4" />
                </button>
              </div>
            </div>
          )}

          {isStaff ? (
            <Alert tone="info">Contas administrativas não realizam compras. Use uma conta de cliente.</Alert>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Button size="lg" variant="secondary" onClick={() => act(false)} loading={busy === 'add'} disabled={!purchasable || !!busy || (item.availability === 'reservado_por_voce')}>
                <Icon name="cart" className="size-5" /> {item.availability === 'reservado_por_voce' ? 'Já no carrinho' : 'Adicionar ao carrinho'}
              </Button>
              <Button size="lg" variant="brand" onClick={() => (item.availability === 'reservado_por_voce' ? nav('/carrinho') : act(true))} loading={busy === 'buy'} disabled={!purchasable || !!busy}>
                {item.availability === 'reservado_por_voce' ? 'Ir para o carrinho' : 'Comprar agora'}
              </Button>
            </div>
          )}
          {!user && purchasable && (
            <p className="flex items-center gap-2 text-xs text-zinc-500">
              <Icon name="lock" className="size-3.5" /> Você poderá navegar livremente; o login é pedido apenas para carrinho e compra.
            </p>
          )}

          <ConditionPanel product={p} showPhotos />

          <div className="card divide-y divide-zinc-100">
            <h2 className="px-5 py-4 font-semibold">Ficha do par</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4 text-sm">
              {[
                ['Marca', p.marca],
                ['Linha de lançamento', p.linha],
                ['Data de lançamento', formatDate(p.dataLancamento)],
                ['Ano de lançamento', String(p.anoLancamento)],
                ['Tamanho da forma', p.tamanhoForma[0].toUpperCase() + p.tamanhoForma.slice(1)],
                ['Tamanhos', p.tamanhos.map((t) => t.tamanho).join(', ')],
                ['Condição', unique ? `Usado/colecionável — ${p.grauDesgaste}` : 'Novo'],
                ['Registro (SKU)', p.sku],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-zinc-500">{k}</dt>
                  <dd className="font-medium text-zinc-900">{v}</dd>
                </div>
              ))}
            </dl>
            {p.descricao && <p className="px-5 py-4 text-sm leading-relaxed text-zinc-600">{p.descricao}</p>}
          </div>
        </div>
      </div>

      {!!related?.length && (
        <section className="mt-16">
          <h2 className="heading mb-5 text-2xl">Você também pode gostar</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((r) => (
              <ProductCard key={r.product.id} item={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
