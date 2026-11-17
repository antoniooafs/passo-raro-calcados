import { CONFIG, MSG } from '../config';
import type { PhotoAngle, ProductKind, ShapeFit, SizeStock, WearGrade } from '../types/domain';
import { ANGLE_LABEL } from '../config';
import { todayISO } from './format';
import type { Errors } from './validators';

/** Dados do formulário de cadastro/edição de calçado (RF01). */
export interface ProductInput {
  kind: ProductKind;
  nome: string;
  descricao: string;
  marca: string;
  linha: string;
  dataLancamento: string;
  anoLancamento: number | '';
  tamanhoForma: ShapeFit | '';
  tamanhos: SizeStock[];
  grauDesgaste?: WearGrade | '';
  estadoFisico: string;
  preco: number | '';
  fotos: { angle: PhotoAngle }[];
}

export type ProductField = keyof ProductInput;

export function minPhotos(kind: ProductKind): number {
  return kind === 'colecionavel' ? CONFIG.MIN_PHOTOS_COLECIONAVEL : CONFIG.MIN_PHOTOS_NOVO;
}

/** RNF03 + RN02 — validação do conjunto de fotos por condição. */
export function validatePhotoSet(kind: ProductKind, fotos: { angle: PhotoAngle }[]): string | null {
  const min = minPhotos(kind);
  if (fotos.length > CONFIG.MAX_PHOTOS) return `Máximo de ${CONFIG.MAX_PHOTOS} fotos.`;
  if (kind === 'colecionavel') {
    const missing = CONFIG.REQUIRED_ANGLES_COLECIONAVEL.filter((a) => !fotos.some((f) => f.angle === a));
    if (fotos.length < min || missing.length) {
      const miss = missing.length ? ` Faltando: ${missing.map((a) => ANGLE_LABEL[a]).join(', ')}.` : '';
      return `Envie no mínimo ${min} fotos, incluindo palmilha, solado e lateral.${miss}`;
    }
  } else if (fotos.length < min) {
    return `Envie no mínimo ${min} fotos.`;
  }
  return null;
}

export function validateProduct(v: ProductInput, now = new Date()): Errors<ProductField> {
  const e: Errors<ProductField> = {};
  const req = (s: string) => s.trim().length >= 2 && s.trim().length <= 80;
  if (!req(v.nome)) e.nome = 'Informe o nome do modelo (2–80 caracteres).';
  if (!req(v.marca)) e.marca = 'Informe a marca.';
  if (!req(v.linha)) e.linha = 'Informe a linha de lançamento.';

  if (!v.dataLancamento) e.dataLancamento = 'Informe a data de lançamento.';
  else if (v.dataLancamento > todayISO(now)) e.dataLancamento = MSG.DATA_FUTURA;
  else if (v.dataLancamento < '1950-01-01') e.dataLancamento = 'Data de lançamento inválida.';

  if (v.anoLancamento === '') e.anoLancamento = 'Informe o ano de lançamento.';
  else if (v.dataLancamento && Number(v.dataLancamento.slice(0, 4)) !== v.anoLancamento)
    e.anoLancamento = 'O ano deve coincidir com a data de lançamento.';

  if (!v.tamanhoForma) e.tamanhoForma = 'Selecione o tamanho da forma.';

  const validSizes = v.tamanhos.every(
    (s) => s.tamanho >= 33 && s.tamanho <= 48 && Number.isInteger(s.quantidade) && s.quantidade >= 0,
  );
  if (v.kind === 'colecionavel') {
    if (v.tamanhos.length !== 1 || v.tamanhos[0].quantidade !== 1 || !validSizes)
      e.tamanhos = 'Item colecionável é peça única: selecione exatamente 1 tamanho (quantidade 1).';
    if (!v.grauDesgaste) e.grauDesgaste = 'Selecione o grau na escala de desgaste.';
    if (v.estadoFisico.trim().length < 20)
      e.estadoFisico = 'Descreva o estado físico do par (mínimo 20 caracteres).';
  } else {
    const total = v.tamanhos.reduce((a, s) => a + s.quantidade, 0);
    if (!v.tamanhos.length || !validSizes || total <= 0)
      e.tamanhos = 'Informe ao menos um tamanho com quantidade em estoque.';
    if (!v.estadoFisico.trim()) e.estadoFisico = 'Informe o estado de conservação.';
  }

  if (v.preco === '' || !(Number(v.preco) > 0)) e.preco = 'Informe um preço maior que zero.';
  else if (Math.abs(Number(v.preco) * 100 - Math.round(Number(v.preco) * 100)) > 1e-6)
    e.preco = 'Use no máximo 2 casas decimais.';

  const photoErr = validatePhotoSet(v.kind, v.fotos);
  if (photoErr) e.fotos = photoErr;
  return e;
}
