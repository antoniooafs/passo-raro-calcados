import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProductCard, ProductCardSkeleton } from '../../components/product';
import { Badge, Button, Checkbox, EmptyState, Icon, Modal, Select, cx } from '../../components/ui';
import { useAsync, useDbVersion, useDocumentTitle } from '../../hooks';
import { formatDate } from '../../lib/format';
import { productService, type CatalogFilters, type Facets, type SortKey } from '../../services/productService';
import type { ProductKind } from '../../types/domain';

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'relevancia', label: 'Relevância' },
  { value: 'mais_vendidos', label: 'Mais vendidos' },
  { value: 'preco_asc', label: 'Menor preço' },
  { value: 'preco_desc', label: 'Maior preço' },
  { value: 'recentes', label: 'Lançamentos mais recentes' },
];

/** Filtros ↔ query string (somente filtros; nunca dados do usuário). */
function readFilters(p: URLSearchParams): CatalogFilters {
  const list = (k: string) => p.get(k)?.split(',').filter(Boolean) ?? [];
  const num = (k: string) => (p.get(k) ? Number(p.get(k)) : undefined);
  return {
    q: p.get('q') ?? undefined,
    marcas: list('marca'),
    linhas: list('linha'),
    tamanhos: list('tam').map(Number),
    kind: (p.get('tipo') as ProductKind) ?? '',
    dataDe: p.get('de') ?? undefined,
    dataAte: p.get('ate') ?? undefined,
    precoMin: num('pmin'),
    precoMax: num('pmax'),
    sort: (p.get('ordem') as SortKey) ?? 'relevancia',
    showUnavailable: p.get('indisp') === '1',
  };
}

function writeFilters(f: CatalogFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.marcas?.length) p.set('marca', f.marcas.join(','));
  if (f.linhas?.length) p.set('linha', f.linhas.join(','));
  if (f.tamanhos?.length) p.set('tam', f.tamanhos.join(','));
  if (f.kind) p.set('tipo', f.kind);
  if (f.dataDe) p.set('de', f.dataDe);
  if (f.dataAte) p.set('ate', f.dataAte);
  if (f.precoMin != null) p.set('pmin', String(f.precoMin));
  if (f.precoMax != null) p.set('pmax', String(f.precoMax));
  if (f.sort && f.sort !== 'relevancia') p.set('ordem', f.sort);
  if (f.showUnavailable) p.set('indisp', '1');
  return p;
}

const toggle = <T,>(arr: T[] | undefined, v: T) => (arr?.includes(v) ? arr.filter((x) => x !== v) : [...(arr ?? []), v]);

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-b border-zinc-200 py-5 first:pt-0 last:border-0">
      <legend className="mb-3 text-sm font-semibold text-zinc-900">{title}</legend>
      {children}
    </fieldset>
  );
}

function Filters({ f, facets, set }: { f: CatalogFilters; facets?: Facets; set: (patch: Partial<CatalogFilters>) => void }) {
  const linhas = useMemo(
    () => (facets?.linhas ?? []).filter((l) => !f.marcas?.length || f.marcas.includes(l.marca)),
    [facets, f.marcas],
  );
  if (!facets) return <div className="h-96 animate-pulse rounded-2xl bg-zinc-100" />;
  return (
    <div>
      <FilterGroup title="Condição">
        <div className="flex flex-wrap gap-2">
          {[
            { v: '', l: 'Todos' },
            { v: 'novo', l: 'Novos' },
            { v: 'colecionavel', l: 'Colecionáveis' },
          ].map((o) => (
            <button key={o.v} onClick={() => set({ kind: o.v as ProductKind | '' })} className={cx('chip', (f.kind ?? '') === o.v && 'chip-active')}>
              {o.l}
            </button>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Marca">
        <div className="space-y-2">
          {facets.marcas.map((m) => (
            <Checkbox key={m} checked={!!f.marcas?.includes(m)} onChange={() => set({ marcas: toggle(f.marcas, m), linhas: [] })}>
              {m}
            </Checkbox>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Linha de lançamento">
        <div className="max-h-56 space-y-2 overflow-auto pr-1">
          {linhas.map((l) => (
            <Checkbox key={l.linha} checked={!!f.linhas?.includes(l.linha)} onChange={() => set({ linhas: toggle(f.linhas, l.linha) })}>
              {l.linha}
            </Checkbox>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Tamanho (BR)">
        <div className="grid grid-cols-5 gap-1.5">
          {facets.tamanhos.map((t) => (
            <button key={t} onClick={() => set({ tamanhos: toggle(f.tamanhos, t) })} className={cx('rounded-lg border py-2 text-sm font-medium transition', f.tamanhos?.includes(t) ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-300 bg-white hover:border-zinc-500')}>
              {t}
            </button>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Data de lançamento">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-zinc-500">
            De
            <input type="date" className="input mt-1 px-2" value={f.dataDe ?? ''} min={facets.dataMin} max={facets.dataMax} onChange={(e) => set({ dataDe: e.target.value || undefined })} />
          </label>
          <label className="text-xs text-zinc-500">
            Até
            <input type="date" className="input mt-1 px-2" value={f.dataAte ?? ''} min={facets.dataMin} max={facets.dataMax} onChange={(e) => set({ dataAte: e.target.value || undefined })} />
          </label>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[2015, 2018, 2021, 2023].map((y) => (
            <button key={y} className="chip px-2.5 py-1 text-xs" onClick={() => set({ dataDe: `${y}-01-01`, dataAte: undefined })}>
              Desde {y}
            </button>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Preço (R$)">
        <div className="grid grid-cols-2 gap-2">
          <input type="number" min={0} placeholder="Mín." className="input" value={f.precoMin ?? ''} onChange={(e) => set({ precoMin: e.target.value ? Number(e.target.value) : undefined })} aria-label="Preço mínimo" />
          <input type="number" min={0} placeholder={`Máx. ${facets.precoMax}`} className="input" value={f.precoMax ?? ''} onChange={(e) => set({ precoMax: e.target.value ? Number(e.target.value) : undefined })} aria-label="Preço máximo" />
        </div>
      </FilterGroup>
      <FilterGroup title="Disponibilidade">
        <Checkbox checked={!!f.showUnavailable} onChange={(v) => set({ showUnavailable: v })}>
          Mostrar reservados, vendidos e esgotados
        </Checkbox>
      </FilterGroup>
    </div>
  );
}

export function CatalogPage() {
  useDocumentTitle('');
  const [params, setParams] = useSearchParams();
  const f = useMemo(() => readFilters(params), [params]);
  const [drawer, setDrawer] = useState(false);
  const live = useDbVersion(['products', 'reservations']);
  const { data: items, loading, error } = useAsync(() => productService.list(f), [params.toString(), live]);
  const { data: facets } = useAsync(() => productService.facets(), [live]);

  const set = (patch: Partial<CatalogFilters>) => setParams(writeFilters({ ...f, ...patch }), { replace: true });
  const clear = () => setParams(writeFilters({ q: f.q, sort: f.sort }), { replace: true });

  const chips: { label: string; remove: () => void }[] = [
    ...(f.q ? [{ label: `“${f.q}”`, remove: () => set({ q: undefined }) }] : []),
    ...(f.kind ? [{ label: f.kind === 'novo' ? 'Novos' : 'Colecionáveis', remove: () => set({ kind: '' }) }] : []),
    ...(f.marcas ?? []).map((m) => ({ label: m, remove: () => set({ marcas: f.marcas!.filter((x) => x !== m) }) })),
    ...(f.linhas ?? []).map((l) => ({ label: l, remove: () => set({ linhas: f.linhas!.filter((x) => x !== l) }) })),
    ...(f.tamanhos ?? []).map((t) => ({ label: `Tam. ${t}`, remove: () => set({ tamanhos: f.tamanhos!.filter((x) => x !== t) }) })),
    ...(f.dataDe ? [{ label: `Desde ${formatDate(f.dataDe)}`, remove: () => set({ dataDe: undefined }) }] : []),
    ...(f.dataAte ? [{ label: `Até ${formatDate(f.dataAte)}`, remove: () => set({ dataAte: undefined }) }] : []),
    ...(f.precoMin != null ? [{ label: `≥ R$ ${f.precoMin}`, remove: () => set({ precoMin: undefined }) }] : []),
    ...(f.precoMax != null ? [{ label: `≤ R$ ${f.precoMax}`, remove: () => set({ precoMax: undefined }) }] : []),
    ...(f.showUnavailable ? [{ label: 'Inclui indisponíveis', remove: () => set({ showUnavailable: false }) }] : []),
  ];

  return (
    <>
      <section className="relative overflow-hidden bg-zinc-950 text-white">
        <div className="absolute inset-0 opacity-30" style={{ background: 'radial-gradient(60% 80% at 85% 20%, #f97316 0%, transparent 60%)' }} />
        <div className="container-page relative grid gap-6 py-12 md:grid-cols-[1.4fr_1fr] md:py-16">
          <div>
            <Badge tone="brand" className="bg-brand-500/15 text-brand-200 ring-brand-500/30">
              <Icon name="sparkles" className="size-3" /> Novos & colecionáveis autenticados
            </Badge>
            <h1 className="font-display mt-4 text-4xl leading-[1.05] font-black tracking-tight sm:text-5xl">
              Cada par tem uma história.
              <br />
              <span className="text-brand-400">A gente registra todas.</span>
            </h1>
            <p className="mt-4 max-w-xl text-zinc-300">
              Navegue livremente. Peças únicas ficam reservadas só para você por 15 minutos, com fotos de palmilha, solado e lateral e grau de desgaste padronizado.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 self-end text-center">
            {[
              { k: '15 min', v: 'reserva exclusiva' },
              { k: 'DS→6', v: 'escala de desgaste' },
              { k: '100%', v: 'clientes verificados' },
            ].map((s) => (
              <div key={s.k} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="font-display text-2xl font-black text-white">{s.k}</p>
                <p className="mt-1 text-xs text-zinc-400">{s.v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="container-page py-8">
        <div className="flex gap-8">
          <aside className="hidden w-64 shrink-0 lg:block">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-auto pr-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-bold">Filtros</h2>
                {chips.length > 0 && (
                  <button onClick={clear} className="text-sm font-medium text-brand-600 hover:underline">
                    Limpar
                  </button>
                )}
              </div>
              <Filters f={f} facets={facets} set={set} />
            </div>
          </aside>

          <section className="min-w-0 flex-1">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-zinc-600" aria-live="polite">
                {loading && !items ? 'Carregando…' : `${items?.length ?? 0} ${items?.length === 1 ? 'produto encontrado' : 'produtos encontrados'}`}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="md" className="lg:hidden" onClick={() => setDrawer(true)}>
                  <Icon name="filter" className="size-4" /> Filtros {chips.length > 0 && <Badge tone="brand">{chips.length}</Badge>}
                </Button>
                <Select value={f.sort} onChange={(e) => set({ sort: e.target.value as SortKey })} aria-label="Ordenar por" className="w-auto">
                  {SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {chips.length > 0 && (
              <div className="mb-5 flex flex-wrap gap-2">
                {chips.map((c) => (
                  <button key={c.label} onClick={c.remove} className="chip chip-active py-1 text-xs">
                    {c.label} <Icon name="x" className="size-3" />
                  </button>
                ))}
              </div>
            )}

            {error ? (
              <EmptyState icon="alert" title="Não foi possível carregar o catálogo">
                {error}
              </EmptyState>
            ) : !items ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }, (_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : items.length === 0 ? (
              <EmptyState
                icon="search"
                title="Nenhum calçado com esses filtros"
                action={
                  <Button variant="secondary" onClick={clear}>
                    Limpar filtros
                  </Button>
                }
              >
                Tente remover algum filtro ou marque “Mostrar reservados, vendidos e esgotados”.
              </EmptyState>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
                {items.map((i) => (
                  <ProductCard key={i.product.id} item={i} />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <Modal
        open={drawer}
        onClose={() => setDrawer(false)}
        title="Filtros"
        footer={
          <>
            <Button variant="ghost" onClick={clear}>
              Limpar
            </Button>
            <Button onClick={() => setDrawer(false)}>Ver {items?.length ?? 0} produtos</Button>
          </>
        }
      >
        <Filters f={f} facets={facets} set={set} />
      </Modal>
    </>
  );
}
