import { onlyDigits } from './format';

function checkDigit(digits: number[]): number {
  const len = digits.length;
  const sum = digits.reduce((acc, n, i) => acc + n * (len + 1 - i), 0);
  const r = (sum * 10) % 11;
  return r === 10 ? 0 : r;
}

/** Valida CPF pelos dígitos verificadores (ESPECIFICACAO.md §18). */
export function isValidCpf(input: string): boolean {
  const cpf = onlyDigits(input);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const nums = cpf.split('').map(Number);
  return checkDigit(nums.slice(0, 9)) === nums[9] && checkDigit(nums.slice(0, 10)) === nums[10];
}

/** Gera um CPF válido a partir de 9 dígitos base (seed e testes). */
export function generateCpf(base?: number[]): string {
  const b = base ?? Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const d1 = checkDigit(b);
  const d2 = checkDigit([...b, d1]);
  return [...b, d1, d2].join('');
}
