import { describe, expect, it } from 'vitest';
import { generateCpf, isValidCpf } from './cpf';
import { checkRate } from './rateLimiter';
import { ageOn, isAdult, validateRegister } from './validators';
import { validatePhotoSet, validateProduct, type ProductInput } from './productRules';
import { MSG } from '../config';

describe('CPF', () => {
  it('aceita CPF válido e recusa inválidos', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('529.982.247-24')).toBe(false);
    expect(isValidCpf('111.111.111-11')).toBe(false);
    expect(isValidCpf('123')).toBe(false);
  });
  it('gera CPFs válidos', () => {
    for (let i = 0; i < 50; i++) expect(isValidCpf(generateCpf())).toBe(true);
  });
});

describe('Maioridade (RE01)', () => {
  const now = new Date(2026, 10, 16); // 16/11/2026
  it('calcula idade considerando o aniversário', () => {
    expect(ageOn('2008-11-16', now)).toBe(18);
    expect(ageOn('2008-11-17', now)).toBe(17);
  });
  it('bloqueia menores de 18 no cadastro', () => {
    expect(isAdult('2008-11-17', now)).toBe(false);
    const e = validateRegister(
      { nome: 'Joao Silva', cpf: '529.982.247-25', dataNascimento: '2010-01-01', telefone: '(35) 99999-0000', email: 'j@x.com', senha: 'Senha123', confirmacao: 'Senha123', termos: true },
      now,
    );
    expect(e.dataNascimento).toBe(MSG.MENOR);
  });
});

describe('Rate limit de login (RNF06)', () => {
  it('permite 5 tentativas e bloqueia a 6ª dentro de 1 minuto', () => {
    let attempts: number[] = [];
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) {
      const r = checkRate(attempts, t + i * 1000, 5, 60_000);
      expect(r.allowed).toBe(true);
      attempts = r.attempts;
    }
    const blocked = checkRate(attempts, t + 10_000, 5, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryInMs).toBe(50_000);
    expect(checkRate(attempts, t + 60_001, 5, 60_000).allowed).toBe(true);
  });
});

describe('Cadastro de calçado (RF01, RN02, RN07)', () => {
  const base: ProductInput = {
    kind: 'colecionavel', nome: 'AJ1 Chicago', descricao: '', marca: 'Nike', linha: 'Air Jordan 1',
    dataLancamento: '2015-05-30', anoLancamento: 2015, tamanhoForma: 'normal',
    tamanhos: [{ tamanho: 42, quantidade: 1 }], grauDesgaste: 'VNDS',
    estadoFisico: 'Usado duas vezes, sem vincos aparentes.', preco: 8900,
    fotos: ['lateral', 'solado', 'palmilha', 'superior', 'caixa'].map((angle) => ({ angle: angle as never })),
  };
  it('aceita colecionável completo', () => {
    expect(validateProduct(base, new Date(2026, 10, 16))).toEqual({});
  });
  it('exige palmilha, solado e lateral para colecionáveis', () => {
    const err = validatePhotoSet('colecionavel', ['lateral', 'superior', 'caixa', 'frontal', 'traseira'].map((a) => ({ angle: a as never })));
    expect(err).toMatch(/Palmilha, Solado/);
  });
  it('exige mínimo de 3 fotos para novos', () => {
    expect(validatePhotoSet('novo', [{ angle: 'lateral' }, { angle: 'solado' }])).toMatch(/3 fotos/);
    expect(validatePhotoSet('novo', [{ angle: 'lateral' }, { angle: 'solado' }, { angle: 'superior' }])).toBeNull();
  });
  it('recusa data de lançamento futura', () => {
    const e = validateProduct({ ...base, dataLancamento: '2027-01-01', anoLancamento: 2027 }, new Date(2026, 10, 16));
    expect(e.dataLancamento).toBe(MSG.DATA_FUTURA);
  });
  it('colecionável deve ser peça única', () => {
    const e = validateProduct({ ...base, tamanhos: [{ tamanho: 42, quantidade: 2 }] }, new Date(2026, 10, 16));
    expect(e.tamanhos).toBeTruthy();
  });
});
