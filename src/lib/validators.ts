import { CONFIG, MSG } from '../config';
import { isValidCpf } from './cpf';
import { onlyDigits, todayISO } from './format';

export type Errors<T extends string = string> = Partial<Record<T, string>>;

export function ageOn(birthISO: string, now = new Date()): number {
  const [y, m, d] = birthISO.split('-').map(Number);
  let age = now.getFullYear() - y;
  const mm = now.getMonth() + 1;
  if (mm < m || (mm === m && now.getDate() < d)) age--;
  return age;
}

/** RE01 — maioridade. */
export function isAdult(birthISO: string, now = new Date()): boolean {
  return ageOn(birthISO, now) >= CONFIG.MIN_AGE;
}

export const isValidEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

export function passwordIssues(p: string): string[] {
  const issues: string[] = [];
  if (p.length < 8) issues.push('mínimo de 8 caracteres');
  if (!/[A-Z]/.test(p)) issues.push('uma letra maiúscula');
  if (!/[a-z]/.test(p)) issues.push('uma letra minúscula');
  if (!/\d/.test(p)) issues.push('um número');
  return issues;
}

/** 0–4, usado pelo medidor de força. */
export function passwordStrength(p: string): number {
  if (!p) return 0;
  const base = 4 - passwordIssues(p).length; // 0..4
  if (base < 4) return Math.max(1, base - 1);
  return p.length >= 12 && /[^A-Za-z0-9]/.test(p) ? 4 : 3;
}

export interface RegisterInput {
  nome: string;
  cpf: string;
  dataNascimento: string;
  telefone: string;
  email: string;
  senha: string;
  confirmacao: string;
  termos: boolean;
}

export function validateRegister(v: RegisterInput, now = new Date()): Errors<keyof RegisterInput> {
  const e: Errors<keyof RegisterInput> = {};
  const nome = v.nome.trim();
  if (nome.length < 3 || nome.length > 80 || !nome.includes(' ')) e.nome = 'Informe nome e sobrenome.';
  if (!isValidCpf(v.cpf)) e.cpf = 'CPF inválido.';
  if (!v.dataNascimento) e.dataNascimento = 'Informe a data de nascimento.';
  else if (v.dataNascimento > todayISO(now) || v.dataNascimento < '1900-01-01')
    e.dataNascimento = 'Data de nascimento inválida.';
  else if (!isAdult(v.dataNascimento, now)) e.dataNascimento = MSG.MENOR;
  const tel = onlyDigits(v.telefone);
  if (tel.length !== 11 || tel[2] !== '9') e.telefone = 'Informe um celular válido com DDD (receberá SMS).';
  if (!isValidEmail(v.email)) e.email = 'E-mail inválido.';
  const pi = passwordIssues(v.senha);
  if (pi.length) e.senha = `A senha precisa de: ${pi.join(', ')}.`;
  if (!v.confirmacao || v.senha !== v.confirmacao) e.confirmacao = 'As senhas não coincidem.';
  if (!v.termos) e.termos = 'É necessário aceitar os termos de uso.';
  return e;
}

export const hasErrors = (e: object) => Object.values(e).some(Boolean);
