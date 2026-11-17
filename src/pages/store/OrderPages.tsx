import { Link, useParams } from 'react-router-dom';
import { ProductImage, WearBadge } from '../../components/product';
import { Badge, ButtonLink, EmptyState, Icon, PageLoader, cx, type Tone } from '../../components/ui';
import { ORDER_FLOW, ORDER_STATUS_LABEL } from '../../config';
import { useAsync, useDbVersion, useDocumentTitle } from '../../hooks';
import { formatCep, formatDateTime, money } from '../../lib/format';
import { orderService } from '../../services/orderService';
import type { Order, OrderStatus } from '../../types/domain';

export const STATUS_TONE: Record<OrderStatus, Tone> = {
  aguardando_pagamento: 'amber',
  pago: 'sky',
  em_separacao: 'violet',
  enviado: 'brand',
  entregue: 'emerald',
  cancelado: 'zinc',
  recusado: 'rose',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{ORDER_STATUS_LABEL[status]}</Badge>;
}

export function OrderTimeline({ order }: { order: Order }) {
  const cur = ORDER_FLOW.indexOf(order.status);
  if (order.status === 'cancelado') return <Badge tone="zinc">Pedido cancelado</Badge>;
  return (
    <ol className="grid grid-cols-4 gap-2">
      {ORDER_FLOW.map((s, i) => {
        const h = order.historico.find((x) => x.status === s);
        return (
          <li key={s} className="text-center">
            <div className={cx('h-1.5 rounded-full', i <= cur ? 'bg-emerald-500' : 'bg-zinc-200')} />
            <p className={cx('mt-2 text-xs font-semibold', i <= cur ? 'text-zinc-900' : 'text-zinc-400')}>{ORDER_STATUS_LABEL[s]}</p>
            {h && <p className="text-[10px] text-zinc-500">{formatDateTime(h.em)}</p>}
          </li>
        );
      })}
    </ol>
  );
}

export function OrderDetail({ order }: { order: Order }) {
  return (
    <div className="space-y-4">
      <div className="card divide-y divide-zinc-100">
        {order.itens.map((i) => (
          <div key={`${i.productId}-${i.tamanho}`} className="flex items-center gap-4 p-4">
            <ProductImage src={i.foto} alt={i.nome} className="size-14 rounded-xl" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-semibold">{i.nome}</p>
              <p className="text-zinc-500">
                {i.marca} · Tam. {i.tamanho} · {i.quantidade} un.
              </p>
            </div>
            {i.grauDesgaste && <WearBadge grade={i.grauDesgaste} />}
            <p className="text-sm font-semibold">{money(i.precoUnitario * i.quantidade)}</p>
          </div>
        ))}
        <dl className="space-y-1 p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-zinc-500">Subtotal</dt>
            <dd>{money(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-zinc-500">Frete</dt>
            <dd>{order.frete ? money(order.frete) : 'Grátis'}</dd>
          </div>
          <div className="flex justify-between text-base font-bold">
            <dt>Total</dt>
            <dd>{money(order.total)}</dd>
          </div>
        </dl>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card p-4 text-sm">
          <p className="mb-1 font-semibold">Entrega</p>
          <p className="text-zinc-600">
            {order.endereco.destinatario}
            <br />
            {order.endereco.logradouro}, {order.endereco.numero} {order.endereco.complemento}
            <br />
            {order.endereco.bairro} · {order.endereco.cidade}/{order.endereco.uf} · {formatCep(order.endereco.cep)}
          </p>
        </div>
        <div className="card p-4 text-sm">
          <p className="mb-1 font-semibold">Pagamento</p>
          <p className="text-zinc-600">
            {order.pagamento.metodo === 'cartao' ? 'Cartão de crédito' : 'PIX'} · aprovado {order.pagamento.aprovadoEm && formatDateTime(order.pagamento.aprovadoEm)}
            <br />
            <span className="font-mono text-xs">Transação {order.pagamento.transacaoId}</span>
          </p>
        </div>
      </div>
      {order.consentimentos.length > 0 && (
        <div className="card p-4 text-sm">
          <p className="mb-2 flex items-center gap-2 font-semibold">
            <Icon name="shield" className="size-4" /> Consentimentos de estado de conservação (RN03)
          </p>
          <ul className="space-y-2">
            {order.consentimentos.map((c) => (
              <li key={c.productId} className="rounded-xl bg-zinc-50 p-3">
                <p className="font-medium">
                  {c.nome} — grau {c.grau}
                </p>
                <p className="text-xs text-zinc-500">Ciência registrada em {formatDateTime(c.aceitoEm)}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function OrderConfirmationPage() {
  const { id = '' } = useParams();
  const live = useDbVersion(['orders']);
  const { data: order, error } = useAsync(() => orderService.get(id), [id, live]);
  useDocumentTitle(order ? `Pedido ${order.numero}` : 'Pedido');
  if (error) return <div className="container-page py-16"><EmptyState icon="search" title={error} /></div>;
  if (!order) return <PageLoader />;
  const fresh = Date.now() - Date.parse(order.criadoEm) < 10 * 60_000;
  return (
    <div className="container-page max-w-3xl py-10">
      {fresh && order.status === 'pago' ? (
        <div className="mb-8 rounded-3xl bg-emerald-600 p-8 text-white">
          <div className="mb-4 w-fit rounded-2xl bg-white/20 p-3">
            <Icon name="check" className="size-7" />
          </div>
          <h1 className="font-display text-3xl font-black">Pedido confirmado!</h1>
          <p className="mt-1 text-emerald-100">Pagamento aprovado. Os itens únicos já foram retirados do catálogo.</p>
          <p className="mt-4 text-sm text-emerald-100">Número do pedido</p>
          <p className="font-mono text-2xl font-bold">{order.numero}</p>
        </div>
      ) : (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-zinc-500">Pedido</p>
            <h1 className="heading font-mono text-2xl">{order.numero}</h1>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>
      )}
      <div className="card mb-4 p-5">
        <OrderTimeline order={order} />
      </div>
      <OrderDetail order={order} />
      <div className="mt-6 flex gap-2">
        <ButtonLink to="/meus-pedidos" variant="secondary">
          Meus pedidos
        </ButtonLink>
        <ButtonLink to="/">Continuar comprando</ButtonLink>
      </div>
    </div>
  );
}

export function MyOrdersPage() {
  useDocumentTitle('Meus pedidos');
  const live = useDbVersion(['orders']);
  const { data: orders } = useAsync(() => orderService.myOrders(), [live]);
  if (!orders) return <PageLoader />;
  return (
    <div className="container-page max-w-4xl py-10">
      <h1 className="heading text-3xl">Meus pedidos</h1>
      <div className="mt-6 space-y-3">
        {orders.length === 0 ? (
          <EmptyState icon="box" title="Você ainda não fez pedidos" action={<ButtonLink to="/">Ver catálogo</ButtonLink>} />
        ) : (
          orders.map((o) => (
            <Link key={o.id} to={`/pedido/${o.id}`} className="card flex items-center gap-4 p-4 transition hover:shadow-md">
              <div className="flex -space-x-3">
                {o.itens.slice(0, 3).map((i) => (
                  <ProductImage key={i.productId} src={i.foto} alt={i.nome} className="size-14 rounded-xl ring-2 ring-white" />
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-sm font-semibold">{o.numero}</p>
                <p className="truncate text-sm text-zinc-500">{o.itens.map((i) => i.nome).join(', ')}</p>
                <p className="text-xs text-zinc-400">{formatDateTime(o.criadoEm)}</p>
              </div>
              <div className="text-right">
                <p className="font-bold">{money(o.total)}</p>
                <OrderStatusBadge status={o.status} />
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
