import { useParams } from 'react-router-dom';
import { AdminPageHeader } from '../../components/layout';
import { AvailabilityBadge, KindBadge, ProductImage, WearBadge } from '../../components/product';
import { Alert, ButtonLink, Icon, PageLoader, cx, type IconName } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useAsync, useDbVersion, useDocumentTitle } from '../../hooks';
import { formatDate, formatDateTime, money } from '../../lib/format';
import { availabilityOf, productService, stockOf } from '../../services/productService';
import type { HistoryType } from '../../types/domain';

const META: Record<HistoryType, { icon: IconName; color: string; label: string }> = {
  cadastro: { icon: 'plus', color: 'bg-sky-100 text-sky-700', label: 'Cadastro' },
  edicao: { icon: 'edit', color: 'bg-zinc-100 text-zinc-700', label: 'Edição' },
  estoque: { icon: 'box', color: 'bg-zinc-100 text-zinc-700', label: 'Estoque' },
  reserva: { icon: 'lock', color: 'bg-orange-100 text-orange-700', label: 'Reserva' },
  reserva_liberada: { icon: 'minus', color: 'bg-zinc-100 text-zinc-700', label: 'Reserva liberada' },
  reserva_expirada: { icon: 'clock', color: 'bg-amber-100 text-amber-700', label: 'Reserva expirada' },
  venda: { icon: 'tag', color: 'bg-emerald-100 text-emerald-700', label: 'Venda' },
  inativacao: { icon: 'eyeOff', color: 'bg-rose-100 text-rose-700', label: 'Inativação' },
  reativacao: { icon: 'eye', color: 'bg-teal-100 text-teal-700', label: 'Reativação' },
};

/** RN06 — histórico individual de cada par (Lab01). */
export function ProductHistoryPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const live = useDbVersion(['history', 'products']);
  const { data, error } = useAsync(() => productService.history(id), [id, live]);
  useDocumentTitle(data ? `Histórico — ${data.product.nome}` : 'Histórico');
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <PageLoader />;
  const p = data.product;
  return (
    <>
      <AdminPageHeader
        title="Histórico do par"
        subtitle={`${p.sku} · registro individual`}
        actions={
          user?.role === 'admin' &&
          p.status !== 'vendido' && (
            <ButtonLink to={`/admin/produtos/${p.id}/editar`} variant="secondary">
              <Icon name="edit" className="size-4" /> Editar
            </ButtonLink>
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="card self-start overflow-hidden">
          <ProductImage src={p.fotos[0]?.src} alt={p.nome} className="aspect-square w-full" />
          <div className="space-y-3 p-5">
            <div className="flex flex-wrap gap-1.5">
              <KindBadge kind={p.kind} />
              <AvailabilityBadge availability={availabilityOf(p).availability} />
              {p.grauDesgaste && <WearBadge grade={p.grauDesgaste} />}
            </div>
            <p className="font-bold">{p.nome}</p>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              {[
                ['Marca', p.marca],
                ['Linha', p.linha],
                ['Lançamento', formatDate(p.dataLancamento)],
                ['Forma', p.tamanhoForma],
                ['Preço', money(p.preco)],
                ['Estoque', `${stockOf(p)} un.`],
                ['Vendidos', String(p.vendidos)],
                ['Fotos', String(p.fotos.length)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-zinc-500">{k}</dt>
                  <dd className="font-medium capitalize">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="rounded-xl bg-zinc-50 p-3 text-xs text-zinc-600">{p.estadoFisico}</p>
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <p className="mb-6 font-bold">Linha do tempo ({data.entries.length} eventos)</p>
          <ol className="relative space-y-6 border-l-2 border-zinc-100 pl-6">
            {data.entries.map((h) => {
              const m = META[h.tipo];
              return (
                <li key={h.id} className="relative">
                  <span className={cx('absolute top-0 -left-[37px] flex size-7 items-center justify-center rounded-full ring-4 ring-white', m.color)}>
                    <Icon name={m.icon} className="size-3.5" />
                  </span>
                  <p className="text-sm font-semibold">{m.label}</p>
                  <p className="text-sm text-zinc-600">{h.descricao}</p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {formatDateTime(h.em)}
                    {h.autor && ` · ${h.autor}`}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </>
  );
}
