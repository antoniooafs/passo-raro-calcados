import { MSG } from '../config';
import { uid } from '../lib/ids';
import { hasErrors } from '../lib/validators';
import { validateProduct, type ProductInput } from '../lib/productRules';
import type { Product, ProductHistoryEntry, ProductKind, ProductPhoto, ProductStatus } from '../types/domain';
import { ApiError, delay } from './api';
import { requireUser, sessionUser } from './authService';
import { db } from './db';
import { addHistory, historyOf } from './historyService';
import { activeReservation, isUnique, sweepReservations } from './reservationService';

export type SortKey = 'relevancia' | 'preco_asc' | 'preco_desc' | 'mais_vendidos' | 'recentes';

/** RF03 — filtros do catálogo. */
export interface CatalogFilters {
  q?: string;
  marcas?: string[];
  linhas?: string[];
  tamanhos?: number[];
  kind?: ProductKind | '';
  dataDe?: string;
  dataAte?: string;
  precoMin?: number;
  precoMax?: number;
  sort?: SortKey;
  showUnavailable?: boolean;
}

export type Availability = 'disponivel' | 'reservado_por_voce' | 'reservado' | 'vendido' | 'esgotado' | 'inativo';

export interface CatalogItem {
  product: Product;
  availability: Availability;
  reservedUntil?: string;
  estoque: number;
}

export interface Facets {
  marcas: string[];
  linhas: { linha: string; marca: string }[];
  tamanhos: number[];
  precoMax: number;
  dataMin: string;
  dataMax: string;
}

export const stockOf = (p: Product) => p.tamanhos.reduce((a, t) => a + t.quantidade, 0);

export function availabilityOf(p: Product, userId?: string): { availability: Availability; reservedUntil?: string } {
  if (p.status === 'inativo') return { availability: 'inativo' };
  if (p.status === 'vendido') return { availability: 'vendido' };
  if (stockOf(p) <= 0) return { availability: 'esgotado' };
  if (isUnique(p)) {
    const r = activeReservation(p.id);
    if (r) return { availability: r.userId === userId ? 'reservado_por_voce' : 'reservado', reservedUntil: r.expiraEm };
  }
  return { availability: 'disponivel' };
}

const isPurchasable = (a: Availability) => a === 'disponivel' || a === 'reservado_por_voce';

function toItem(p: Product, userId?: string): CatalogItem {
  return { product: p, ...availabilityOf(p, userId), estoque: stockOf(p) };
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

function diff(a: Product, b: Product): string[] {
  const fields: (keyof Product)[] = [
    'nome', 'descricao', 'marca', 'linha', 'dataLancamento', 'tamanhoForma', 'grauDesgaste', 'estadoFisico', 'preco',
  ];
  const changed = fields.filter((f) => JSON.stringify(a[f]) !== JSON.stringify(b[f])).map(String);
  if (JSON.stringify(a.tamanhos) !== JSON.stringify(b.tamanhos)) changed.push('tamanhos/estoque');
  if (a.fotos.map((f) => f.id).join() !== b.fotos.map((f) => f.id).join()) changed.push('fotos');
  return changed;
}

function nextSku(kind: ProductKind): string {
  const n = db.get('products').length + 1;
  return `${kind === 'novo' ? 'NV' : 'CL'}-${String(n).padStart(5, '0')}`;
}

export const productService = {
  /** Catálogo público — sem necessidade de login (RF03). */
  async list(f: CatalogFilters = {}): Promise<CatalogItem[]> {
    await delay();
    sweepReservations();
    const userId = sessionUser()?.id;
    const q = f.q ? norm(f.q) : '';
    let items = db
      .get('products')
      .filter((p) => p.status !== 'inativo')
      .map((p) => toItem(p, userId))
      .filter(({ product: p, availability }) => {
        if (!f.showUnavailable && !isPurchasable(availability)) return false;
        if (q && !norm(`${p.nome} ${p.marca} ${p.linha} ${p.sku}`).includes(q)) return false;
        if (f.marcas?.length && !f.marcas.includes(p.marca)) return false;
        if (f.linhas?.length && !f.linhas.includes(p.linha)) return false;
        if (f.kind && p.kind !== f.kind) return false;
        if (f.dataDe && p.dataLancamento < f.dataDe) return false;
        if (f.dataAte && p.dataLancamento > f.dataAte) return false;
        if (f.precoMin != null && p.preco < f.precoMin) return false;
        if (f.precoMax != null && p.preco > f.precoMax) return false;
        if (f.tamanhos?.length) {
          const sizes = p.tamanhos.filter((t) => t.quantidade > 0 || !isPurchasable(availability)).map((t) => t.tamanho);
          if (!f.tamanhos.some((t) => sizes.includes(t))) return false;
        }
        return true;
      });

    const rank = (a: Availability) => (isPurchasable(a) ? 0 : 1);
    const sorters: Record<SortKey, (a: CatalogItem, b: CatalogItem) => number> = {
      relevancia: (a, b) => b.product.vendidos - a.product.vendidos || b.product.criadoEm.localeCompare(a.product.criadoEm),
      preco_asc: (a, b) => a.product.preco - b.product.preco,
      preco_desc: (a, b) => b.product.preco - a.product.preco,
      mais_vendidos: (a, b) => b.product.vendidos - a.product.vendidos,
      recentes: (a, b) => b.product.dataLancamento.localeCompare(a.product.dataLancamento),
    };
    const sorter = sorters[f.sort ?? 'relevancia'];
    items = items.sort((a, b) => rank(a.availability) - rank(b.availability) || sorter(a, b));
    return items;
  },

  async facets(): Promise<Facets> {
    const ps = db.get('products').filter((p) => p.status !== 'inativo');
    const linhas = new Map<string, string>();
    ps.forEach((p) => linhas.set(p.linha, p.marca));
    const datas = ps.map((p) => p.dataLancamento).sort();
    return {
      marcas: [...new Set(ps.map((p) => p.marca))].sort(),
      linhas: [...linhas].map(([linha, marca]) => ({ linha, marca })).sort((a, b) => a.linha.localeCompare(b.linha)),
      tamanhos: [...new Set(ps.flatMap((p) => p.tamanhos.map((t) => t.tamanho)))].sort((a, b) => a - b),
      precoMax: Math.ceil(Math.max(0, ...ps.map((p) => p.preco))),
      dataMin: datas[0] ?? '',
      dataMax: datas[datas.length - 1] ?? '',
    };
  },

  async get(id: string): Promise<CatalogItem> {
    await delay();
    sweepReservations();
    const p = db.get('products').find((x) => x.id === id);
    const user = sessionUser();
    const staff = user && user.role !== 'cliente';
    if (!p || (p.status === 'inativo' && !staff)) throw new ApiError('NOT_FOUND', 'Produto não encontrado.');
    return toItem(p, user?.id);
  },

  async related(p: Product, limit = 4): Promise<CatalogItem[]> {
    const userId = sessionUser()?.id;
    return db
      .get('products')
      .filter((x) => x.id !== p.id && x.status === 'ativo' && (x.marca === p.marca || x.linha === p.linha))
      .map((x) => toItem(x, userId))
      .filter((i) => isPurchasable(i.availability))
      .slice(0, limit);
  },

  // ---------------- Administração (RF01, RF10) ----------------

  async adminList(f: { q?: string; kind?: ProductKind | ''; status?: ProductStatus | '' } = {}): Promise<CatalogItem[]> {
    requireUser(['admin', 'funcionario']);
    await delay(150);
    sweepReservations();
    const q = f.q ? norm(f.q) : '';
    return db
      .get('products')
      .filter((p) => (!f.kind || p.kind === f.kind) && (!f.status || p.status === f.status))
      .filter((p) => !q || norm(`${p.nome} ${p.marca} ${p.linha} ${p.sku}`).includes(q))
      .sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm))
      .map((p) => toItem(p));
  },

  /** Sugestões para agilizar o cadastro (RNF04). */
  async suggestions(): Promise<{ marcas: string[]; linhasPorMarca: Record<string, string[]> }> {
    const ps = db.get('products');
    const linhasPorMarca: Record<string, string[]> = {};
    ps.forEach((p) => {
      linhasPorMarca[p.marca] = [...new Set([...(linhasPorMarca[p.marca] ?? []), p.linha])].sort();
    });
    return { marcas: Object.keys(linhasPorMarca).sort(), linhasPorMarca };
  },

  async create(input: ProductInput, fotos: ProductPhoto[]): Promise<Product> {
    const admin = requireUser(['admin']);
    await delay();
    const errors = validateProduct({ ...input, fotos });
    if (hasErrors(errors)) throw new ApiError('VALIDATION', 'Verifique os campos obrigatórios.', { errors });
    const now = new Date().toISOString();
    const p: Product = {
      id: uid('prd'),
      sku: nextSku(input.kind),
      nome: input.nome.trim(),
      descricao: input.descricao.trim(),
      marca: input.marca.trim(),
      linha: input.linha.trim(),
      dataLancamento: input.dataLancamento,
      anoLancamento: Number(input.anoLancamento),
      tamanhoForma: input.tamanhoForma as Product['tamanhoForma'],
      kind: input.kind,
      tamanhos: input.tamanhos.filter((t) => input.kind === 'colecionavel' || t.quantidade >= 0).sort((a, b) => a.tamanho - b.tamanho),
      grauDesgaste: input.kind === 'colecionavel' ? (input.grauDesgaste || undefined) : undefined,
      estadoFisico: input.estadoFisico.trim(),
      fotos,
      preco: Number(input.preco),
      vendidos: 0,
      status: 'ativo',
      criadoEm: now,
      atualizadoEm: now,
    };
    db.update('products', (rows) => [...rows, p]);
    addHistory(p.id, 'cadastro', `Cadastrado (${p.kind === 'novo' ? 'novo' : `colecionável, grau ${p.grauDesgaste}`}) — ${p.fotos.length} fotos, estoque ${stockOf(p)}.`, admin.id);
    return p;
  },

  async update(id: string, input: ProductInput, fotos: ProductPhoto[]): Promise<Product> {
    const admin = requireUser(['admin']);
    await delay();
    const current = db.get('products').find((p) => p.id === id);
    if (!current) throw new ApiError('NOT_FOUND', 'Produto não encontrado.');
    if (current.status === 'vendido') throw new ApiError('CONFLICT', 'Par já vendido não pode ser editado.');
    if (current.kind !== input.kind) throw new ApiError('VALIDATION', 'O tipo do produto não pode ser alterado após o cadastro.');
    const errors = validateProduct({ ...input, fotos });
    if (hasErrors(errors)) throw new ApiError('VALIDATION', 'Verifique os campos obrigatórios.', { errors });
    if (isUnique(current) && activeReservation(id))
      throw new ApiError('CONFLICT', 'Este par está reservado por um cliente. Aguarde o fim da reserva para editar.');
    const next: Product = {
      ...current,
      nome: input.nome.trim(),
      descricao: input.descricao.trim(),
      marca: input.marca.trim(),
      linha: input.linha.trim(),
      dataLancamento: input.dataLancamento,
      anoLancamento: Number(input.anoLancamento),
      tamanhoForma: input.tamanhoForma as Product['tamanhoForma'],
      tamanhos: [...input.tamanhos].sort((a, b) => a.tamanho - b.tamanho),
      grauDesgaste: current.kind === 'colecionavel' ? (input.grauDesgaste || undefined) : undefined,
      estadoFisico: input.estadoFisico.trim(),
      fotos,
      preco: Number(input.preco),
      atualizadoEm: new Date().toISOString(),
    };
    const changed = diff(current, next);
    db.update('products', (rows) => rows.map((p) => (p.id === id ? next : p)));
    if (changed.length) addHistory(id, 'edicao', `Campos alterados: ${changed.join(', ')}.`, admin.id);
    return next;
  },

  async setStatus(id: string, status: 'ativo' | 'inativo'): Promise<Product> {
    const admin = requireUser(['admin']);
    await delay(150);
    const p = db.get('products').find((x) => x.id === id);
    if (!p) throw new ApiError('NOT_FOUND', 'Produto não encontrado.');
    if (p.status === 'vendido') throw new ApiError('CONFLICT', 'Par vendido não pode ser reativado nem inativado.');
    if (status === 'inativo' && activeReservation(id))
      throw new ApiError('CONFLICT', 'Par reservado por um cliente; aguarde o fim da reserva.');
    const next = { ...p, status, atualizadoEm: new Date().toISOString() };
    db.update('products', (rows) => rows.map((x) => (x.id === id ? next : x)));
    addHistory(id, status === 'inativo' ? 'inativacao' : 'reativacao', status === 'inativo' ? 'Removido do catálogo.' : 'Devolvido ao catálogo.', admin.id);
    return next;
  },

  async adjustStock(id: string, tamanho: number, quantidade: number): Promise<Product> {
    const admin = requireUser(['admin']);
    await delay(150);
    const p = db.get('products').find((x) => x.id === id);
    if (!p) throw new ApiError('NOT_FOUND', 'Produto não encontrado.');
    if (isUnique(p)) throw new ApiError('VALIDATION', 'Itens colecionáveis são peças únicas; o estoque não pode ser ajustado.');
    if (!Number.isInteger(quantidade) || quantidade < 0) throw new ApiError('VALIDATION', 'Quantidade inválida.');
    const before = p.tamanhos.find((t) => t.tamanho === tamanho)?.quantidade ?? 0;
    const tamanhos = p.tamanhos.some((t) => t.tamanho === tamanho)
      ? p.tamanhos.map((t) => (t.tamanho === tamanho ? { ...t, quantidade } : t))
      : [...p.tamanhos, { tamanho, quantidade }].sort((a, b) => a.tamanho - b.tamanho);
    const next = { ...p, tamanhos, atualizadoEm: new Date().toISOString() };
    db.update('products', (rows) => rows.map((x) => (x.id === id ? next : x)));
    addHistory(id, 'estoque', `Tamanho ${tamanho}: ${before} → ${quantidade} unidade(s).`, admin.id);
    return next;
  },

  async history(id: string): Promise<{ product: Product; entries: (ProductHistoryEntry & { autor?: string })[] }> {
    requireUser(['admin', 'funcionario']);
    await delay(150);
    sweepReservations();
    const product = db.get('products').find((p) => p.id === id);
    if (!product) throw new ApiError('NOT_FOUND', 'Produto não encontrado.');
    const users = db.get('users');
    return {
      product,
      entries: historyOf(id).map((h) => ({ ...h, autor: users.find((u) => u.id === h.autorId)?.nome })),
    };
  },

  async getForEdit(id: string): Promise<Product> {
    requireUser(['admin']);
    const p = db.get('products').find((x) => x.id === id);
    if (!p) throw new ApiError('NOT_FOUND', MSG.INDISPONIVEL);
    return p;
  },
};
