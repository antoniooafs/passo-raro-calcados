import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminPageHeader } from '../../components/layout';
import { AvailabilityBadge, KindBadge, ProductImage, ReservationTimer, WearBadge } from '../../components/product';
import { Button, ButtonLink, EmptyState, Icon, Input, Modal, PageLoader, Select } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync, useDbVersion, useDocumentTitle } from '../../hooks';
import { money } from '../../lib/format';
import { errorMessage } from '../../services/api';
import { productService, type CatalogItem } from '../../services/productService';
import type { ProductKind, ProductStatus } from '../../types/domain';

/** RF10 — Gerenciar estoque e produtos. */
export function ProductsPage() {
  useDocumentTitle('Produtos');
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const toast = useToast();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<ProductKind | ''>('');
  const [status, setStatus] = useState<ProductStatus | ''>('');
  const live = useDbVersion(['products', 'reservations']);
  const { data: items } = useAsync(() => productService.adminList({ q, kind, status }), [q, kind, status, live]);
  const [stockOf, setStockOf] = useState<CatalogItem | null>(null);
  const [draft, setDraft] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);

  const toggle = async (i: CatalogItem) => {
    try {
      await productService.setStatus(i.product.id, i.product.status === 'ativo' ? 'inativo' : 'ativo');
      toast.success(i.product.status === 'ativo' ? 'Produto removido do catálogo.' : 'Produto reativado.');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const openStock = (i: CatalogItem) => {
    setStockOf(i);
    setDraft(Object.fromEntries(i.product.tamanhos.map((t) => [t.tamanho, t.quantidade])));
  };

  const saveStock = async () => {
    if (!stockOf) return;
    setBusy(true);
    try {
      for (const t of stockOf.product.tamanhos) {
        if (draft[t.tamanho] !== t.quantidade) await productService.adjustStock(stockOf.product.id, t.tamanho, draft[t.tamanho]);
      }
      toast.success('Estoque atualizado.');
      setStockOf(null);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AdminPageHeader
        title="Produtos e estoque"
        subtitle="Cada par tem registro e histórico individuais."
        actions={
          isAdmin && (
            <ButtonLink to="/admin/produtos/novo" variant="brand">
              <Icon name="plus" className="size-4" /> Cadastrar calçado
            </ButtonLink>
          )
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px_200px]">
        <Input placeholder="Buscar por nome, marca, linha ou SKU" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        <Select value={kind} onChange={(e) => setKind(e.target.value as ProductKind | '')} aria-label="Tipo">
          <option value="">Todos os tipos</option>
          <option value="novo">Novos</option>
          <option value="colecionavel">Colecionáveis</option>
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value as ProductStatus | '')} aria-label="Status">
          <option value="">Todos os status</option>
          <option value="ativo">Ativos</option>
          <option value="inativo">Inativos</option>
          <option value="vendido">Vendidos</option>
        </Select>
      </div>

      {!items ? (
        <PageLoader />
      ) : items.length === 0 ? (
        <EmptyState icon="tag" title="Nenhum produto encontrado" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base min-w-[860px]">
            <thead>
              <tr>
                <th>Produto</th>
                <th>Tipo</th>
                <th>Estoque</th>
                <th>Preço</th>
                <th>Vendidos</th>
                <th>Situação</th>
                <th className="text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => {
                const p = i.product;
                return (
                  <tr key={p.id} className="hover:bg-zinc-50/60">
                    <td>
                      <div className="flex items-center gap-3">
                        <ProductImage src={p.fotos[0]?.src} alt={p.nome} className="size-12 rounded-lg" />
                        <div className="min-w-0">
                          <Link to={`/produto/${p.id}`} className="block max-w-xs truncate font-semibold hover:underline">
                            {p.nome}
                          </Link>
                          <p className="text-xs text-zinc-500">
                            {p.sku} · {p.marca} · {p.linha}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <KindBadge kind={p.kind} />
                        {p.grauDesgaste && <WearBadge grade={p.grauDesgaste} />}
                      </div>
                    </td>
                    <td className="tabular-nums">
                      {p.kind === 'colecionavel' ? (
                        <span>Tam. {p.tamanhos[0]?.tamanho} · {i.estoque} un.</span>
                      ) : (
                        <span className={i.estoque <= 5 ? 'font-semibold text-amber-600' : ''}>{i.estoque} un. · {p.tamanhos.length} tam.</span>
                      )}
                    </td>
                    <td className="font-semibold tabular-nums">{money(p.preco)}</td>
                    <td className="tabular-nums">{p.vendidos}</td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <AvailabilityBadge availability={i.availability} />
                        {i.reservedUntil && <ReservationTimer expiraEm={i.reservedUntil} compact />}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <ButtonLink to={`/admin/produtos/${p.id}/historico`} variant="ghost" size="sm" title="Histórico do par">
                          <Icon name="history" className="size-4" />
                        </ButtonLink>
                        {isAdmin && p.status !== 'vendido' && (
                          <>
                            {p.kind === 'novo' && (
                              <Button variant="ghost" size="sm" onClick={() => openStock(i)} title="Ajustar estoque">
                                <Icon name="box" className="size-4" />
                              </Button>
                            )}
                            <ButtonLink to={`/admin/produtos/${p.id}/editar`} variant="ghost" size="sm" title="Editar">
                              <Icon name="edit" className="size-4" />
                            </ButtonLink>
                            <Button variant="ghost" size="sm" onClick={() => toggle(i)} title={p.status === 'ativo' ? 'Inativar' : 'Reativar'}>
                              <Icon name={p.status === 'ativo' ? 'eyeOff' : 'eye'} className="size-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={!!stockOf}
        onClose={() => setStockOf(null)}
        title={`Estoque — ${stockOf?.product.nome ?? ''}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setStockOf(null)}>
              Cancelar
            </Button>
            <Button onClick={saveStock} loading={busy}>
              Salvar
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {stockOf?.product.tamanhos.map((t) => (
            <Input key={t.tamanho} label={`Tam. ${t.tamanho}`} type="number" min={0} value={draft[t.tamanho] ?? 0} onChange={(e) => setDraft((d) => ({ ...d, [t.tamanho]: Math.max(0, Math.floor(Number(e.target.value) || 0)) }))} />
          ))}
        </div>
        <p className="mt-3 text-xs text-zinc-500">Cada ajuste é registrado no histórico do produto.</p>
      </Modal>
    </>
  );
}
