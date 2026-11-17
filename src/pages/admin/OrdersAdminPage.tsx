import { useState } from 'react';
import { AdminPageHeader } from '../../components/layout';
import { Button, EmptyState, Icon, Modal, PageLoader, cx } from '../../components/ui';
import { ORDER_FLOW, ORDER_STATUS_LABEL } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync, useDbVersion, useDocumentTitle } from '../../hooks';
import { formatDateTime, money } from '../../lib/format';
import { errorMessage } from '../../services/api';
import { orderService } from '../../services/orderService';
import type { Order, OrderStatus } from '../../types/domain';
import { OrderDetail, OrderStatusBadge, OrderTimeline } from '../store/OrderPages';

const FILTERS: (OrderStatus | '')[] = ['', 'pago', 'em_separacao', 'enviado', 'entregue', 'cancelado'];
const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  pago: 'Iniciar separação',
  em_separacao: 'Marcar como enviado',
  enviado: 'Confirmar entrega',
};

/** RF11 — Funcionário separa, atualiza e acompanha pedidos. */
export function OrdersAdminPage() {
  useDocumentTitle('Pedidos');
  const { user } = useAuth();
  const toast = useToast();
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const live = useDbVersion(['orders']);
  const { data: orders } = useAsync(() => orderService.adminList(status), [status, live]);
  const [open, setOpen] = useState<(Order & { cliente: string }) | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (o: Order, fn: () => Promise<Order>, msg: string) => {
    setBusy(o.id);
    try {
      const next = await fn();
      toast.success(msg);
      if (open?.id === o.id) setOpen({ ...open, ...next });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <AdminPageHeader title="Pedidos" subtitle="Fluxo operacional: pago → em separação → enviado → entregue." />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setStatus(f)} className={cx('chip', status === f && 'chip-active')}>
            {f ? ORDER_STATUS_LABEL[f] : 'Todos'}
          </button>
        ))}
      </div>
      {!orders ? (
        <PageLoader />
      ) : orders.length === 0 ? (
        <EmptyState icon="truck" title="Nenhum pedido neste status" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base min-w-[800px]">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Cliente</th>
                <th>Itens</th>
                <th>Total</th>
                <th>Status</th>
                <th className="text-right">Ação</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-zinc-50/60">
                  <td>
                    <button onClick={() => setOpen(o)} className="font-mono font-semibold hover:underline">
                      {o.numero}
                    </button>
                    <p className="text-xs text-zinc-500">{formatDateTime(o.criadoEm)}</p>
                  </td>
                  <td>{o.cliente}</td>
                  <td className="max-w-xs">
                    <p className="truncate">{o.itens.map((i) => `${i.nome} (${i.tamanho})`).join(', ')}</p>
                    {o.consentimentos.length > 0 && (
                      <p className="flex items-center gap-1 text-xs text-violet-700">
                        <Icon name="shield" className="size-3" /> {o.consentimentos.length} consentimento(s) de desgaste
                      </p>
                    )}
                  </td>
                  <td className="font-semibold tabular-nums">{money(o.total)}</td>
                  <td>
                    <OrderStatusBadge status={o.status} />
                  </td>
                  <td className="text-right">
                    {NEXT_LABEL[o.status] ? (
                      <Button size="sm" loading={busy === o.id} onClick={() => act(o, () => orderService.advance(o.id), `Pedido ${o.numero}: ${ORDER_STATUS_LABEL[ORDER_FLOW[ORDER_FLOW.indexOf(o.status) + 1]]}.`)}>
                        {NEXT_LABEL[o.status]}
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setOpen(o)}>
                        Detalhes
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={!!open}
        onClose={() => setOpen(null)}
        size="lg"
        title={open ? `Pedido ${open.numero}` : ''}
        footer={
          open && (
            <>
              {user?.role === 'admin' && ['pago', 'em_separacao'].includes(open.status) && (
                <Button variant="danger" loading={busy === open.id} onClick={() => act(open, () => orderService.cancel(open.id), 'Pedido cancelado; estoque devolvido.')}>
                  Cancelar pedido
                </Button>
              )}
              {NEXT_LABEL[open.status] && (
                <Button loading={busy === open.id} onClick={() => act(open, () => orderService.advance(open.id), 'Status atualizado.')}>
                  {NEXT_LABEL[open.status]}
                </Button>
              )}
            </>
          )
        }
      >
        {open && (
          <div className="space-y-4">
            <p className="text-sm text-zinc-600">
              Cliente: <strong>{open.cliente}</strong>
            </p>
            <OrderTimeline order={open} />
            <OrderDetail order={open} />
          </div>
        )}
      </Modal>
    </>
  );
}
