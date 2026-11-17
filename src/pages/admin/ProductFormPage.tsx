import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AdminPageHeader } from '../../components/layout';
import { ProductImage } from '../../components/product';
import { Alert, Badge, Button, Icon, Input, PageLoader, Select, Spinner, Textarea, cx } from '../../components/ui';
import { ANGLE_LABEL, CONFIG, MSG, SHAPE_LABEL, WEAR_GRADES, WEAR_SCALE } from '../../config';
import { useToast } from '../../context/ToastContext';
import { useAsync, useDocumentTitle, useStopwatch } from '../../hooks';
import { formatBytes, formatCountdown, todayISO } from '../../lib/format';
import { uid } from '../../lib/ids';
import { processPhotos } from '../../lib/image';
import { minPhotos, validateProduct, type ProductField, type ProductInput } from '../../lib/productRules';
import { hasErrors } from '../../lib/validators';
import { ApiError, errorMessage } from '../../services/api';
import { imageStore } from '../../services/imageStore';
import { productService } from '../../services/productService';
import type { PhotoAngle, ProductKind, ProductPhoto, Product } from '../../types/domain';

const ANGLES = Object.keys(ANGLE_LABEL) as PhotoAngle[];
const LAST_KEY = 'passoraro:lastProductDefaults';

const emptyInput = (kind: ProductKind): ProductInput => ({
  kind,
  nome: '',
  descricao: '',
  marca: '',
  linha: '',
  dataLancamento: '',
  anoLancamento: '',
  tamanhoForma: 'normal',
  tamanhos: [],
  grauDesgaste: '',
  estadoFisico: kind === 'novo' ? 'Novo, na caixa original, nunca usado.' : '',
  preco: '',
  fotos: [],
});

function fromProduct(p: Product): ProductInput {
  return {
    kind: p.kind,
    nome: p.nome,
    descricao: p.descricao,
    marca: p.marca,
    linha: p.linha,
    dataLancamento: p.dataLancamento,
    anoLancamento: p.anoLancamento,
    tamanhoForma: p.tamanhoForma,
    tamanhos: p.tamanhos,
    grauDesgaste: p.grauDesgaste ?? '',
    estadoFisico: p.estadoFisico,
    preco: p.preco,
    fotos: p.fotos,
  };
}

/** Escolhe o próximo ângulo ainda não usado, priorizando os obrigatórios (RN02). */
function nextAngle(kind: ProductKind, used: PhotoAngle[]): PhotoAngle {
  const order: PhotoAngle[] = kind === 'colecionavel' ? ['lateral', 'solado', 'palmilha', 'lateral_interna', 'superior', 'frontal', 'traseira', 'caixa', 'detalhe'] : ['lateral', 'lateral_interna', 'superior', 'solado', 'frontal', 'traseira', 'palmilha', 'caixa', 'detalhe'];
  return order.find((a) => !used.includes(a)) ?? 'detalhe';
}

function Section({ n, title, desc, children, error }: { n: number; title: string; desc?: string; children: React.ReactNode; error?: boolean }) {
  return (
    <section className={cx('card p-5 sm:p-6', error && 'ring-2 ring-rose-200')}>
      <div className="mb-5 flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white">{n}</span>
        <div>
          <h2 className="font-bold">{title}</h2>
          {desc && <p className="text-sm text-zinc-500">{desc}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** RF01 / UC01 — Cadastrar calçado (e editar). */
export function ProductFormPage() {
  const { id } = useParams();
  const editing = !!id;
  useDocumentTitle(editing ? 'Editar calçado' : 'Cadastrar calçado');
  const nav = useNavigate();
  const toast = useToast();
  const elapsed = useStopwatch();
  const { data: existing, error: loadError } = useAsync(() => (id ? productService.getForEdit(id) : Promise.resolve(null)), [id]);
  const { data: sugg } = useAsync(() => productService.suggestions(), []);
  const { data: allProducts } = useAsync(() => productService.adminList(), []);

  const [v, setV] = useState<ProductInput>(() => emptyInput('novo'));
  const [photos, setPhotos] = useState<ProductPhoto[]>([]);
  const [chosen, setChosen] = useState(editing);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [upload, setUpload] = useState<{ done: number; total: number } | null>(null);
  const [uploadReport, setUploadReport] = useState<{ ms: number; errors: string[]; count: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const newRefs = useRef<string[]>([]);
  const saved = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (existing) {
      setV(fromProduct(existing));
      setPhotos(existing.fotos);
      setChosen(true);
    }
  }, [existing]);

  // Remove do IndexedDB fotos enviadas mas não salvas.
  useEffect(
    () => () => {
      if (!saved.current) newRefs.current.forEach((r) => void imageStore.remove(r));
    },
    [],
  );

  const errors = useMemo(() => validateProduct({ ...v, fotos: photos }), [v, photos]);
  const err = (k: ProductField) => (showErrors ? errors[k] : undefined);
  const set = <K extends keyof ProductInput>(k: K, val: ProductInput[K]) => setV((s) => ({ ...s, [k]: val }));

  if (editing && loadError) return <Alert tone="error">{loadError}</Alert>;
  if (editing && !existing) return <PageLoader />;

  const choose = (kind: ProductKind) => {
    let base = emptyInput(kind);
    try {
      const last = JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null') as Partial<ProductInput> | null;
      if (last) base = { ...base, marca: last.marca ?? '', linha: last.linha ?? '', tamanhoForma: last.tamanhoForma ?? 'normal' };
    } catch {
      /* sem histórico */
    }
    setV(base);
    setPhotos([]);
    setChosen(true);
  };

  /** RNF04 — duplicar dados recorrentes de um produto existente. */
  const duplicateFrom = (pid: string) => {
    const p = allProducts?.find((i) => i.product.id === pid)?.product;
    if (!p) return;
    setV((s) => ({
      ...s,
      nome: p.nome,
      marca: p.marca,
      linha: p.linha,
      dataLancamento: p.dataLancamento,
      anoLancamento: p.anoLancamento,
      tamanhoForma: p.tamanhoForma,
      descricao: p.descricao,
      preco: p.preco,
    }));
    toast.info(`Dados de “${p.nome}” copiados. Revise tamanho, condição e fotos.`);
  };

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    const room = CONFIG.MAX_PHOTOS - photos.length;
    if (room <= 0) return toast.warning(`Máximo de ${CONFIG.MAX_PHOTOS} fotos.`);
    const batch = files.slice(0, room);
    setUpload({ done: 0, total: batch.length });
    setUploadReport(null);
    const res = await processPhotos(batch, (done, total) => setUpload({ done, total }));
    const added: ProductPhoto[] = [];
    const used = photos.map((p) => p.angle);
    for (const r of res.ok) {
      try {
        const ref = await imageStore.put(r.blob);
        newRefs.current.push(ref);
        const angle = nextAngle(v.kind, [...used, ...added.map((a) => a.angle)]);
        added.push({ id: uid('pho'), angle, src: ref, width: r.width, height: r.height, bytes: r.bytes });
      } catch (e) {
        res.errors.push(errorMessage(e));
      }
    }
    setPhotos((p) => [...p, ...added]);
    setUpload(null);
    setUploadReport({ ms: res.ms, errors: res.errors, count: added.length });
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    void addFiles([...e.dataTransfer.files]);
  };

  const movePhoto = (i: number, d: -1 | 1) =>
    setPhotos((ps) => {
      const n = [...ps];
      const j = i + d;
      if (j < 0 || j >= n.length) return ps;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  const submit = async () => {
    setShowErrors(true);
    setServerError(null);
    if (hasErrors(errors)) {
      toast.error('Há campos obrigatórios pendentes.');
      setTimeout(() => document.querySelector('[aria-invalid="true"], .ring-rose-200')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      return;
    }
    setBusy(true);
    try {
      const p = editing ? await productService.update(id!, v, photos) : await productService.create(v, photos);
      saved.current = true;
      try {
        localStorage.setItem(LAST_KEY, JSON.stringify({ marca: v.marca, linha: v.linha, tamanhoForma: v.tamanhoForma }));
      } catch {
        /* opcional */
      }
      toast.success(editing ? 'Alterações salvas.' : `${MSG.CADASTRO_OK} Tempo: ${formatCountdown(elapsed)}.`, p.sku);
      nav('/admin/produtos');
    } catch (e) {
      setServerError(errorMessage(e));
      if (e instanceof ApiError && e.details?.errors) setShowErrors(true);
    } finally {
      setBusy(false);
    }
  };

  // ---------- Etapa 2 do UC01: escolha do tipo ----------
  if (!chosen)
    return (
      <>
        <AdminPageHeader title="Cadastrar calçado" subtitle="Selecione o tipo de produto. O formulário se adapta à escolha." />
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { kind: 'novo' as const, icon: 'box' as const, title: 'Calçado novo', desc: 'Estoque por tamanho, mínimo de 3 fotos.', tone: 'bg-sky-100 text-sky-700' },
            { kind: 'colecionavel' as const, icon: 'sparkles' as const, title: 'Usado / colecionável', desc: 'Peça única (quantidade 1), escala de desgaste, mínimo de 5 fotos incluindo palmilha, solado e lateral.', tone: 'bg-violet-100 text-violet-700' },
          ].map((o) => (
            <button key={o.kind} onClick={() => choose(o.kind)} className="card group p-6 text-left transition hover:-translate-y-0.5 hover:shadow-md">
              <div className={cx('mb-4 w-fit rounded-2xl p-3', o.tone)}>
                <Icon name={o.icon} className="size-7" />
              </div>
              <p className="text-lg font-bold">{o.title}</p>
              <p className="mt-1 text-sm text-zinc-600">{o.desc}</p>
              <p className="mt-4 flex items-center gap-1 text-sm font-semibold text-brand-600">
                Começar <Icon name="chevronRight" className="size-4 transition group-hover:translate-x-1" />
              </p>
            </button>
          ))}
        </div>
      </>
    );

  const unique = v.kind === 'colecionavel';
  const linhas = sugg?.linhasPorMarca[v.marca] ?? Object.values(sugg?.linhasPorMarca ?? {}).flat();
  const min = minPhotos(v.kind);
  const overTime = elapsed > CONFIG.PRODUCT_FORM_TARGET_MS;

  return (
    <>
      <AdminPageHeader
        title={editing ? 'Editar calçado' : 'Cadastrar calçado'}
        subtitle={editing ? `${existing?.sku} · ${existing?.nome}` : unique ? 'Usado / colecionável — peça única' : 'Calçado novo'}
        actions={
          <div className={cx('flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold', overTime ? 'bg-amber-100 text-amber-800' : 'bg-white text-zinc-700 ring-1 ring-zinc-200')} title="Meta RNF04: cadastro em até 3 minutos">
            <Icon name="timer" className="size-4" />
            <span className="font-mono tabular-nums">{formatCountdown(elapsed)}</span>
            <span className="font-normal text-zinc-500">/ meta 03:00</span>
          </div>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {!editing && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-zinc-300 bg-white p-4 text-sm">
              <Icon name="copy" className="size-4 text-zinc-500" />
              <span className="font-medium">Agilizar:</span>
              <select className="input w-auto max-w-xs py-1.5" defaultValue="" onChange={(e) => e.target.value && duplicateFrom(e.target.value)} aria-label="Duplicar dados de um produto existente">
                <option value="">Copiar dados de um produto existente…</option>
                {allProducts?.map((i) => (
                  <option key={i.product.id} value={i.product.id}>
                    {i.product.marca} — {i.product.nome}
                  </option>
                ))}
              </select>
              <button className="text-sm font-semibold text-brand-600 hover:underline" onClick={() => setChosen(false)}>
                Trocar tipo
              </button>
            </div>
          )}

          <Section n={1} title="Identificação" desc="Marca e linha sugerem valores já cadastrados.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input wrapperClassName="sm:col-span-2" label="Nome do modelo" required value={v.nome} onChange={(e) => set('nome', e.target.value)} error={err('nome')} placeholder='Ex.: Air Jordan 1 Retro High OG "Chicago"' />
              <div>
                <Input label="Marca" required list="dl-marcas" value={v.marca} onChange={(e) => set('marca', e.target.value)} error={err('marca')} />
                <datalist id="dl-marcas">{sugg?.marcas.map((m) => <option key={m} value={m} />)}</datalist>
                <div className="mt-2 flex flex-wrap gap-1">
                  {sugg?.marcas.slice(0, 6).map((m) => (
                    <button key={m} type="button" onClick={() => set('marca', m)} className={cx('chip px-2 py-0.5 text-xs', v.marca === m && 'chip-active')}>
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Input label="Linha de lançamento" required list="dl-linhas" value={v.linha} onChange={(e) => set('linha', e.target.value)} error={err('linha')} />
                <datalist id="dl-linhas">{[...new Set(linhas)].map((l) => <option key={l} value={l} />)}</datalist>
                <div className="mt-2 flex flex-wrap gap-1">
                  {[...new Set(linhas)].slice(0, 6).map((l) => (
                    <button key={l} type="button" onClick={() => set('linha', l)} className={cx('chip px-2 py-0.5 text-xs', v.linha === l && 'chip-active')}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              <Textarea wrapperClassName="sm:col-span-2" label="Descrição" value={v.descricao} onChange={(e) => set('descricao', e.target.value)} rows={3} />
            </div>
          </Section>

          <Section n={2} title="Lançamento e forma">
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Data de lançamento"
                required
                type="date"
                max={todayISO()}
                value={v.dataLancamento}
                onChange={(e) => {
                  set('dataLancamento', e.target.value);
                  if (e.target.value) set('anoLancamento', Number(e.target.value.slice(0, 4)));
                }}
                error={err('dataLancamento')}
              />
              <Input label="Ano de lançamento" required type="number" min={1950} max={new Date().getFullYear()} value={v.anoLancamento} onChange={(e) => set('anoLancamento', e.target.value ? Number(e.target.value) : '')} error={err('anoLancamento')} hint="Preenchido pela data." />
              <Select label="Tamanho da forma" required value={v.tamanhoForma} onChange={(e) => set('tamanhoForma', e.target.value as ProductInput['tamanhoForma'])} error={err('tamanhoForma')}>
                {(Object.keys(SHAPE_LABEL) as (keyof typeof SHAPE_LABEL)[]).map((k) => (
                  <option key={k} value={k}>
                    {k[0].toUpperCase() + k.slice(1)}
                  </option>
                ))}
              </Select>
            </div>
          </Section>

          <Section n={3} title={unique ? 'Tamanho (peça única)' : 'Tamanhos e quantidades'} desc={unique ? 'Itens colecionáveis têm quantidade fixa igual a 1.' : 'Marque os tamanhos disponíveis e informe a quantidade de cada um.'} error={!!err('tamanhos')}>
            {unique ? (
              <Select label="Tamanho (BR)" required value={v.tamanhos[0]?.tamanho ?? ''} onChange={(e) => set('tamanhos', e.target.value ? [{ tamanho: Number(e.target.value), quantidade: 1 }] : [])} error={err('tamanhos')} wrapperClassName="max-w-xs">
                <option value="">Selecione…</option>
                {CONFIG.SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {CONFIG.SIZES.map((s) => {
                    const row = v.tamanhos.find((t) => t.tamanho === s);
                    return (
                      <div key={s} className={cx('rounded-xl border p-2 text-center transition', row ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200')}>
                        <button type="button" className="w-full text-sm font-bold" onClick={() => set('tamanhos', row ? v.tamanhos.filter((t) => t.tamanho !== s) : [...v.tamanhos, { tamanho: s, quantidade: 1 }].sort((a, b) => a.tamanho - b.tamanho))} aria-pressed={!!row}>
                          {s}
                        </button>
                        {row && (
                          <input
                            type="number"
                            min={0}
                            value={row.quantidade}
                            onChange={(e) => set('tamanhos', v.tamanhos.map((t) => (t.tamanho === s ? { ...t, quantidade: Math.max(0, Math.floor(Number(e.target.value) || 0)) } : t)))}
                            className="mt-1 w-full rounded-md border border-zinc-300 px-1 py-0.5 text-center text-sm"
                            aria-label={`Quantidade do tamanho ${s}`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <button type="button" className="chip px-2 py-0.5" onClick={() => set('tamanhos', [38, 39, 40, 41, 42, 43].map((t) => ({ tamanho: t, quantidade: 1 })))}>
                    Grade masculina 38–43
                  </button>
                  <button type="button" className="chip px-2 py-0.5" onClick={() => set('tamanhos', [34, 35, 36, 37, 38, 39].map((t) => ({ tamanho: t, quantidade: 1 })))}>
                    Grade feminina 34–39
                  </button>
                  <span className="ml-auto self-center font-semibold text-zinc-600">Total em estoque: {v.tamanhos.reduce((a, t) => a + t.quantidade, 0)}</span>
                </div>
                {err('tamanhos') && <p className="mt-2 text-xs font-medium text-rose-600">{err('tamanhos')}</p>}
              </>
            )}
          </Section>

          <Section n={4} title="Estado de conservação" desc={unique ? 'Escala padronizada do mercado de sneakers (RN02).' : undefined} error={!!(err('grauDesgaste') || err('estadoFisico'))}>
            {unique && (
              <div className="mb-4 grid gap-2 sm:grid-cols-3">
                {WEAR_GRADES.map((g) => (
                  <button key={g} type="button" onClick={() => set('grauDesgaste', g)} className={cx('rounded-xl border-2 p-3 text-left transition', v.grauDesgaste === g ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 hover:border-zinc-400')} aria-pressed={v.grauDesgaste === g}>
                    <p className="font-bold">
                      {g === 'DS' || g === 'VNDS' ? g : `${g}/10`} <span className="text-xs font-medium text-zinc-500">{WEAR_SCALE[g].nome}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-600">{WEAR_SCALE[g].criterio}</p>
                  </button>
                ))}
                {err('grauDesgaste') && <p className="text-xs font-medium text-rose-600 sm:col-span-3">{err('grauDesgaste')}</p>}
              </div>
            )}
            <Textarea label={unique ? 'Descrição do estado físico' : 'Estado de conservação'} required value={v.estadoFisico} onChange={(e) => set('estadoFisico', e.target.value)} error={err('estadoFisico')} rows={3} hint={unique ? `${v.estadoFisico.trim().length}/20 caracteres mínimos — descreva vincos, solado, palmilha, caixa, acessórios.` : undefined} />
          </Section>

          <Section n={5} title="Fotos em alta resolução" desc={`Mínimo ${min} fotos${unique ? ', incluindo palmilha, solado e lateral' : ''}. Mín. ${CONFIG.PHOTO_MIN_DIMENSION}×${CONFIG.PHOTO_MIN_DIMENSION}px, JPEG/PNG/WebP até 15 MB. Compressão automática em até 1 minuto.`} error={!!err('fotos')}>
            {unique && (
              <div className="mb-4 flex flex-wrap gap-2">
                {CONFIG.REQUIRED_ANGLES_COLECIONAVEL.map((a) => {
                  const ok = photos.some((p) => p.angle === a);
                  return (
                    <Badge key={a} tone={ok ? 'emerald' : 'rose'}>
                      <Icon name={ok ? 'check' : 'alert'} className="size-3" /> {ANGLE_LABEL[a]}
                    </Badge>
                  );
                })}
                <Badge tone={photos.length >= min ? 'emerald' : 'zinc'}>
                  {photos.length}/{min} fotos
                </Badge>
              </div>
            )}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => !upload && fileInput.current?.click()}
              className={cx('flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition', dragOver ? 'border-brand-500 bg-brand-50' : 'border-zinc-300 hover:border-zinc-500')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInput.current?.click()}
            >
              {upload ? (
                <>
                  <Spinner className="size-7 text-brand-500" />
                  <p className="text-sm font-semibold">
                    Validando e comprimindo {upload.done}/{upload.total}…
                  </p>
                </>
              ) : (
                <>
                  <Icon name="upload" className="size-7 text-zinc-400" />
                  <p className="text-sm font-semibold">Arraste as fotos aqui ou clique para selecionar</p>
                  <p className="text-xs text-zinc-500">Você pode enviar várias de uma vez. Ângulos são sugeridos automaticamente.</p>
                </>
              )}
              <input
                ref={fileInput}
                type="file"
                multiple
                accept={CONFIG.PHOTO_TYPES.join(',')}
                className="sr-only"
                onChange={(e) => {
                  void addFiles([...(e.target.files ?? [])]);
                  e.target.value = '';
                }}
              />
            </div>
            {uploadReport && (
              <div className="mt-3 space-y-2">
                {uploadReport.count > 0 && (
                  <Alert tone={uploadReport.ms < CONFIG.PHOTO_TIMEOUT_MS ? 'success' : 'warning'}>
                    {uploadReport.count} foto(s) processada(s) em {(uploadReport.ms / 1000).toFixed(1)} s (limite: 60 s).
                  </Alert>
                )}
                {uploadReport.errors.map((e) => (
                  <Alert key={e} tone="error">
                    {e}
                  </Alert>
                ))}
              </div>
            )}
            {photos.length > 0 && (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {photos.map((p, i) => (
                  <li key={p.id} className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
                    <div className="relative">
                      <ProductImage src={p.src} alt={ANGLE_LABEL[p.angle]} className="aspect-square w-full" />
                      {i === 0 && <span className="absolute top-2 left-2 rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-bold text-white">CAPA</span>}
                      <button type="button" onClick={() => setPhotos((ps) => ps.filter((x) => x.id !== p.id))} className="absolute top-2 right-2 rounded-full bg-white/90 p-1.5 text-rose-600 shadow hover:bg-white" aria-label="Remover foto">
                        <Icon name="trash" className="size-3.5" />
                      </button>
                    </div>
                    <div className="space-y-1.5 p-2">
                      <select value={p.angle} onChange={(e) => setPhotos((ps) => ps.map((x) => (x.id === p.id ? { ...x, angle: e.target.value as PhotoAngle } : x)))} className="w-full rounded-md border border-zinc-300 px-1.5 py-1 text-xs" aria-label="Ângulo da foto">
                        {ANGLES.map((a) => (
                          <option key={a} value={a}>
                            {ANGLE_LABEL[a]}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center justify-between text-[10px] text-zinc-500">
                        <span>
                          {p.width}×{p.height}
                          {p.bytes ? ` · ${formatBytes(p.bytes)}` : ''}
                        </span>
                        <span className="flex">
                          <button type="button" onClick={() => movePhoto(i, -1)} disabled={i === 0} className="rounded p-0.5 hover:bg-zinc-100 disabled:opacity-30" aria-label="Mover para a esquerda">
                            <Icon name="chevronLeft" className="size-3.5" />
                          </button>
                          <button type="button" onClick={() => movePhoto(i, 1)} disabled={i === photos.length - 1} className="rounded p-0.5 hover:bg-zinc-100 disabled:opacity-30" aria-label="Mover para a direita">
                            <Icon name="chevronRight" className="size-3.5" />
                          </button>
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {err('fotos') && <p className="mt-3 text-sm font-medium text-rose-600">{err('fotos')}</p>}
          </Section>

          <Section n={6} title="Preço">
            <Input label="Preço de venda (R$)" required type="number" min={0} step="0.01" value={v.preco} onChange={(e) => set('preco', e.target.value ? Number(e.target.value) : '')} error={err('preco')} wrapperClassName="max-w-xs" />
          </Section>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-8 xl:self-start">
          <div className="card p-5">
            <p className="mb-3 font-bold">Checklist do cadastro</p>
            <ul className="space-y-2 text-sm">
              {(
                [
                  ['nome', 'Nome do modelo'],
                  ['marca', 'Marca'],
                  ['linha', 'Linha de lançamento'],
                  ['dataLancamento', 'Data de lançamento'],
                  ['anoLancamento', 'Ano de lançamento'],
                  ['tamanhoForma', 'Tamanho da forma'],
                  ['tamanhos', unique ? 'Tamanho (qtd. 1)' : 'Tamanhos e estoque'],
                  ...(unique ? [['grauDesgaste', 'Grau de desgaste'] as const] : []),
                  ['estadoFisico', 'Estado de conservação'],
                  ['fotos', `Fotos (mín. ${min})`],
                  ['preco', 'Preço'],
                ] as [ProductField, string][]
              ).map(([k, l]) => (
                <li key={k} className="flex items-center gap-2">
                  <span className={cx('flex size-5 items-center justify-center rounded-full', errors[k] ? 'bg-zinc-100 text-zinc-400' : 'bg-emerald-100 text-emerald-700')}>
                    <Icon name={errors[k] ? 'minus' : 'check'} className="size-3" />
                  </span>
                  <span className={errors[k] ? 'text-zinc-500' : 'text-zinc-900'}>{l}</span>
                </li>
              ))}
            </ul>
          </div>
          {serverError && <Alert tone="error">{serverError}</Alert>}
          <Button size="lg" block variant="brand" onClick={submit} loading={busy} disabled={!!upload}>
            <Icon name="check" className="size-5" /> {editing ? 'Salvar alterações' : 'Finalizar Cadastro'}
          </Button>
          <Button block variant="ghost" onClick={() => nav('/admin/produtos')}>
            Cancelar
          </Button>
        </aside>
      </div>
    </>
  );
}
