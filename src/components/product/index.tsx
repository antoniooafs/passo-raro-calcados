import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ANGLE_LABEL, WEAR_GRADES, WEAR_SCALE } from '../../config';
import { useCountdown } from '../../hooks';
import { formatCountdown, formatDate, money } from '../../lib/format';
import { imageStore } from '../../services/imageStore';
import type { Availability, CatalogItem } from '../../services/productService';
import type { Product, ProductPhoto, WearGrade } from '../../types/domain';
import { Badge, Icon, cx, type Tone } from '../ui';

// ---------------------------------------------------------------- Imagem
export function ProductImage({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(src && !src.startsWith('idb:') ? src : null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    setFailed(false);
    if (!src) {
      setUrl(null);
      return;
    }
    if (!src.startsWith('idb:')) {
      setUrl(src);
      return;
    }
    imageStore.resolve(src).then((u) => {
      if (!alive) return;
      if (u) setUrl(u);
      else setFailed(true);
    });
    return () => {
      alive = false;
    };
  }, [src]);
  if (failed || !src)
    return (
      <div className={cx('flex items-center justify-center bg-zinc-100 text-zinc-400', className)}>
        <Icon name="image" className="size-8" />
      </div>
    );
  if (!url) return <div className={cx('animate-pulse bg-zinc-100', className)} />;
  return <img src={url} alt={alt} className={cx('object-cover', className)} loading="lazy" draggable={false} />;
}

// ---------------------------------------------------------------- Desgaste
export function WearBadge({ grade, className }: { grade: WearGrade; className?: string }) {
  const w = WEAR_SCALE[grade];
  return (
    <Badge tone={w.tone as Tone} className={className}>
      {grade === 'DS' || grade === 'VNDS' ? grade : `${grade}/10`}
      <span className="font-medium opacity-70">· {grade === 'DS' || grade === 'VNDS' ? w.nome : 'desgaste'}</span>
    </Badge>
  );
}

/** Régua visual da escala padronizada (RN02). */
export function WearScale({ grade }: { grade: WearGrade }) {
  const idx = WEAR_GRADES.indexOf(grade);
  return (
    <div>
      <div className="flex gap-1">
        {WEAR_GRADES.map((g, i) => (
          <div key={g} className="flex-1 text-center">
            <div className={cx('h-2 rounded-full', i <= idx ? (i < 2 ? 'bg-emerald-500' : i < 4 ? 'bg-amber-400' : 'bg-rose-500') : 'bg-zinc-200')} />
            <span className={cx('mt-1 block text-[10px] font-semibold', i === idx ? 'text-zinc-900' : 'text-zinc-400')}>{g === 'DS' || g === 'VNDS' ? g : `${g}/10`}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Disponibilidade
const AV: Record<Availability, { label: string; tone: Tone }> = {
  disponivel: { label: 'Disponível', tone: 'emerald' },
  reservado_por_voce: { label: 'Reservado para você', tone: 'brand' },
  reservado: { label: 'Reservado', tone: 'amber' },
  vendido: { label: 'Vendido', tone: 'zinc' },
  esgotado: { label: 'Esgotado', tone: 'zinc' },
  inativo: { label: 'Inativo', tone: 'zinc' },
};

export function AvailabilityBadge({ availability }: { availability: Availability }) {
  const a = AV[availability];
  return <Badge tone={a.tone}>{a.label}</Badge>;
}

export function KindBadge({ kind }: { kind: Product['kind'] }) {
  return kind === 'colecionavel' ? (
    <Badge tone="violet">
      <Icon name="sparkles" className="size-3" /> Colecionável · peça única
    </Badge>
  ) : (
    <Badge tone="sky">Novo</Badge>
  );
}

// ---------------------------------------------------------------- Contador de reserva (RN01)
export function ReservationTimer({ expiraEm, compact }: { expiraEm?: string; compact?: boolean }) {
  const ms = useCountdown(expiraEm);
  if (!expiraEm) return null;
  const urgent = ms < 2 * 60_000;
  if (compact)
    return (
      <span className={cx('inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums', urgent ? 'text-rose-600' : 'text-brand-700')}>
        <Icon name="timer" className="size-3.5" />
        {formatCountdown(ms)}
      </span>
    );
  return (
    <div className={cx('flex items-center gap-3 rounded-xl border px-4 py-3', urgent ? 'border-rose-200 bg-rose-50' : 'border-brand-200 bg-brand-50')}>
      <div className={cx('rounded-lg p-1.5', urgent ? 'bg-rose-100 text-rose-700' : 'pulse-ring bg-brand-100 text-brand-700')}>
        <Icon name="lock" className="size-4" />
      </div>
      <div className="text-sm">
        <p className="font-semibold text-zinc-900">
          Reservado para você por <span className={cx('font-mono tabular-nums', urgent ? 'text-rose-600' : 'text-brand-700')}>{formatCountdown(ms)}</span>
        </p>
        <p className="text-xs text-zinc-600">Peça única: ninguém mais pode comprá-la enquanto a reserva estiver ativa.</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Card do catálogo
export function ProductCard({ item }: { item: CatalogItem }) {
  const { product: p, availability } = item;
  const unavailable = availability !== 'disponivel' && availability !== 'reservado_por_voce';
  const sizes = p.tamanhos.filter((t) => t.quantidade > 0).map((t) => t.tamanho);
  return (
    <Link
      to={`/produto/${p.id}`}
      className={cx('group card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md', unavailable && 'opacity-70')}
    >
      <div className="relative aspect-square overflow-hidden bg-zinc-100">
        <ProductImage src={p.fotos[0]?.src} alt={p.nome} className="size-full transition duration-300 group-hover:scale-105" />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {p.kind === 'colecionavel' && p.grauDesgaste && <WearBadge grade={p.grauDesgaste} />}
          {p.kind === 'novo' && <Badge tone="sky">Novo</Badge>}
        </div>
        {availability !== 'disponivel' && (
          <div className="absolute top-3 right-3">
            <AvailabilityBadge availability={availability} />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">
          {p.marca} · {p.linha}
        </p>
        <h3 className="mt-1 line-clamp-2 font-semibold text-zinc-900">{p.nome}</h3>
        <p className="mt-1 text-xs text-zinc-500">Lançamento {formatDate(p.dataLancamento)}</p>
        <div className="mt-auto flex items-end justify-between pt-3">
          <p className="text-lg font-extrabold text-zinc-900">{money(p.preco)}</p>
          <p className="text-xs text-zinc-500">
            {p.kind === 'colecionavel' ? `Tam. ${p.tamanhos[0]?.tamanho}` : sizes.length ? `${sizes[0]}–${sizes[sizes.length - 1]}` : '—'}
          </p>
        </div>
        {availability === 'reservado_por_voce' && (
          <div className="mt-2">
            <ReservationTimer expiraEm={item.reservedUntil} compact />
          </div>
        )}
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="aspect-square animate-pulse bg-zinc-100" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-1/2 animate-pulse rounded bg-zinc-100" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-zinc-100" />
        <div className="h-5 w-1/3 animate-pulse rounded bg-zinc-100" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Galeria (RF04)
export function Gallery({ photos, alt }: { photos: ProductPhoto[]; alt: string }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const cur = photos[i];
  useEffect(() => {
    setI(0);
  }, [photos]);
  if (!photos.length) return <ProductImage alt={alt} className="aspect-square w-full rounded-2xl" />;
  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row">
      <div className="flex gap-2 overflow-x-auto md:w-20 md:flex-col">
        {photos.map((p, k) => (
          <button
            key={p.id}
            onClick={() => setI(k)}
            className={cx('relative aspect-square w-16 shrink-0 overflow-hidden rounded-xl border-2 md:w-full', k === i ? 'border-zinc-900' : 'border-transparent opacity-70 hover:opacity-100')}
            aria-label={`Ver foto: ${ANGLE_LABEL[p.angle]}`}
          >
            <ProductImage src={p.src} alt={`${alt} — ${ANGLE_LABEL[p.angle]}`} className="size-full" />
          </button>
        ))}
      </div>
      <div className="relative flex-1 self-start">
        <button className="block w-full cursor-zoom-in overflow-hidden rounded-2xl bg-zinc-100" onClick={() => setZoom(true)} aria-label="Ampliar foto">
          <ProductImage src={cur.src} alt={`${alt} — ${ANGLE_LABEL[cur.angle]}`} className="aspect-square w-full" />
        </button>
        <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-zinc-700 shadow">{ANGLE_LABEL[cur.angle]}</span>
        {photos.length > 1 && (
          <>
            <button onClick={() => setI((i - 1 + photos.length) % photos.length)} className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white" aria-label="Foto anterior">
              <Icon name="chevronLeft" className="size-4" />
            </button>
            <button onClick={() => setI((i + 1) % photos.length)} className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white" aria-label="Próxima foto">
              <Icon name="chevronRight" className="size-4" />
            </button>
          </>
        )}
      </div>
      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-4" onClick={() => setZoom(false)} role="dialog" aria-label="Foto ampliada">
          <ProductImage src={cur.src} alt={alt} className="max-h-full max-w-full rounded-xl object-contain" />
          <button className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20" aria-label="Fechar">
            <Icon name="x" />
          </button>
          <span className="absolute bottom-6 rounded-full bg-white/10 px-4 py-1.5 text-sm text-white">{ANGLE_LABEL[cur.angle]}</span>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Painel de condição (RF08)
export function ConditionPanel({ product, showPhotos }: { product: Product; showPhotos?: boolean }) {
  if (product.kind !== 'colecionavel' || !product.grauDesgaste) return null;
  const w = WEAR_SCALE[product.grauDesgaste];
  const proofPhotos = product.fotos.filter((f) => ['palmilha', 'solado', 'lateral'].includes(f.angle));
  return (
    <div className="space-y-4 rounded-2xl border border-violet-200 bg-violet-50/60 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-zinc-900">Estado de conservação</p>
        <WearBadge grade={product.grauDesgaste} />
      </div>
      <WearScale grade={product.grauDesgaste} />
      <p className="text-sm text-zinc-600">
        <strong className="text-zinc-800">{w.nome}:</strong> {w.criterio}
      </p>
      <blockquote className="rounded-xl bg-white p-3 text-sm text-zinc-700 ring-1 ring-violet-100">{product.estadoFisico}</blockquote>
      {showPhotos && (
        <div className="grid grid-cols-3 gap-2">
          {proofPhotos.map((f) => (
            <figure key={f.id} className="overflow-hidden rounded-xl bg-white ring-1 ring-violet-100">
              <ProductImage src={f.src} alt={ANGLE_LABEL[f.angle]} className="aspect-square w-full" />
              <figcaption className="px-2 py-1 text-center text-xs font-medium text-zinc-600">{ANGLE_LABEL[f.angle]}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
