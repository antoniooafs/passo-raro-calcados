import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminPageHeader } from '../../components/layout';
import { ReservationTimer } from '../../components/product';
import { Alert, Button, ButtonLink, Checkbox, Icon, Modal, PageLoader, type IconName } from '../../components/ui';
import { ORDER_STATUS_LABEL } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync, useDbVersion, useDocumentTitle } from '../../hooks';
import { money } from '../../lib/format';
import { adminService } from '../../services/adminService';
import type { OrderStatus } from '../../types/domain';
import { STATUS_TONE } from '../store/OrderPages';

const DOT: Partial<Record<string, string>> = {
  amber: 'bg-amber-500',
  sky: 'bg-sky-500',
  violet: 'bg-violet-500',
  brand: 'bg-orange-500',
  emerald: 'bg-emerald-500',
  zinc: 'bg-zinc-400',
  rose: 'bg-rose-500',
};

function Kpi({ icon, label, value, sub }: { icon: IconName; label: string; value: string; sub?: string }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-zinc-500">{label}</p>
        <span className="rounded-lg bg-zinc-100 p-1.5 text-zinc-600">
          <Icon name={icon} className="size-4" />
        </span>
      </div>
      <p className="font-display mt-2 text-2xl font-black text-zinc-900 tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-zinc-500">{sub}</p>}
    </div>
  );
}

/** RF12 — painel com indicadores. */
export function DashboardPage() {
  useDocumentTitle('Painel');
  const { user } = useAuth();
  const toast = useToast();
  const live = useDbVersion(['orders', 'products', 'reservations', 'users', 'settings']);
  const { data: s } = useAsync(() => adminService.summary(), [live]);
  const settings = adminService.getSettings();
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!s) return <PageLoader />;
  const maxDia = Math.max(1, ...s.vendasPorDia.map((d) => d.total));

  return (
    <>
      <AdminPageHeader
        title={`Olá, ${user?.nome.split(' ')[0]}`}
        subtitle="Indicadores da loja em tempo real."
        actions={
          user?.role === 'admin' && (
            <ButtonLink to="/admin/produtos/novo" variant="brand">
              <Icon name="plus" className="size-4" /> Cadastrar calçado
            </ButtonLink>
          )
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon="tag" label="Receita" value={money(s.receita)} sub={`Ticket médio ${money(s.ticketMedio)}`} />
        <Kpi icon="truck" label="Pedidos" value={String(s.pedidos)} sub={`${s.pedidosPorStatus.pago ?? 0} aguardando separação`} />
        <Kpi icon="box" label="Produtos ativos" value={String(s.produtosAtivos)} sub={`${s.colecionaveisDisponiveis} colecionáveis`} />
        <Kpi icon="users" label="Clientes" value={String(s.clientes)} sub={`${s.verificacoesPendentes} com verificação pendente`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <p className="font-bold">Vendas — últimos 14 dias</p>
          <div className="mt-6 flex h-44 items-end gap-1.5" role="img" aria-label="Gráfico de vendas por dia">
            {s.vendasPorDia.map((d) => (
              <div key={d.dia} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                <div className="w-full rounded-t-md bg-brand-500 transition group-hover:bg-brand-600" style={{ height: `${Math.max(2, (d.total / maxDia) * 100)}%`, opacity: d.total ? 1 : 0.15 }} />
                <span className="mt-1.5 text-[10px] text-zinc-400">{d.dia.slice(8)}</span>
                <span className="pointer-events-none absolute -top-8 hidden rounded-md bg-zinc-900 px-2 py-1 text-[10px] whitespace-nowrap text-white group-hover:block">{money(d.total)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <p className="mb-4 font-bold">Pedidos por status</p>
          <ul className="space-y-2.5">
            {(Object.keys(ORDER_STATUS_LABEL) as OrderStatus[])
              .filter((k) => s.pedidosPorStatus[k])
              .map((k) => (
                <li key={k} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${DOT[STATUS_TONE[k]] ?? 'bg-zinc-400'}`} />
                    {ORDER_STATUS_LABEL[k]}
                  </span>
                  <span className="font-semibold tabular-nums">{s.pedidosPorStatus[k]}</span>
                </li>
              ))}
          </ul>
          <ButtonLink to="/admin/pedidos" variant="secondary" size="sm" className="mt-5 w-full">
            Gerenciar pedidos
          </ButtonLink>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="card p-5">
          <p className="mb-1 font-bold">Reservas ativas agora</p>
          <p className="mb-4 text-xs text-zinc-500">Peças únicas bloqueadas por 15 min (RN01).</p>
          {s.reservasAtivas.length === 0 ? (
            <p className="text-sm text-zinc-500">Nenhuma reserva ativa.</p>
          ) : (
            <ul className="space-y-3">
              {s.reservasAtivas.map((r) => (
                <li key={r.produto + r.expiraEm} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.produto}</span>
                    <span className="text-xs text-zinc-500">{r.cliente}</span>
                  </span>
                  <ReservationTimer expiraEm={r.expiraEm} compact />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card p-5">
          <p className="mb-4 font-bold">Estoque baixo (novos)</p>
          {s.estoqueBaixo.length === 0 ? (
            <p className="text-sm text-zinc-500">Nenhum produto com estoque baixo.</p>
          ) : (
            <ul className="space-y-2.5">
              {s.estoqueBaixo.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                  <Link to={`/admin/produtos/${p.id}/historico`} className="truncate hover:underline">
                    {p.nome}
                  </Link>
                  <span className={`font-semibold tabular-nums ${p.estoque === 0 ? 'text-rose-600' : 'text-amber-600'}`}>{p.estoque} un.</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card p-5">
          <p className="mb-4 font-bold">Mais vendidos</p>
          <ol className="space-y-2.5">
            {s.maisVendidos.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 text-sm">
                <span className="flex size-6 items-center justify-center rounded-full bg-zinc-100 text-xs font-bold">{i + 1}</span>
                <span className="flex-1 truncate">{p.nome}</span>
                <span className="font-semibold tabular-nums">{p.vendidos}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {user?.role === 'admin' && (
        <div className="card mt-6 space-y-4 p-5">
          <p className="font-bold">Ferramentas de demonstração</p>
          <Checkbox
            checked={settings.demoShortReservation}
            onChange={async (v) => {
              await adminService.setDemoShortReservation(v);
              toast.info(v ? 'Novas reservas durarão 1 minuto.' : 'Reservas voltaram a durar 15 minutos.');
            }}
          >
            <strong>Reserva curta (1 minuto)</strong> — facilita testar a expiração. A regra de produção (RN01) continua sendo 15 minutos.
          </Checkbox>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={() => setConfirmReset(true)}>
              <Icon name="history" className="size-4" /> Restaurar dados de demonstração
            </Button>
            <p className="text-xs text-zinc-500">Apaga pedidos, reservas, usuários criados e produtos cadastrados.</p>
          </div>
        </div>
      )}

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Restaurar dados?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                await adminService.resetDemo();
                window.location.href = '/login';
              }}
            >
              Restaurar
            </Button>
          </>
        }
      >
        <Alert tone="warning">Todos os dados locais serão substituídos pelos dados iniciais e todas as sessões serão encerradas.</Alert>
      </Modal>
    </>
  );
}
