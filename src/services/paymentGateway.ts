/**
 * Sistema de Pagamento terceirizado (entidade externa — Lab03).
 * Simulado: recebe os dados da transação, devolve autorização ou recusa.
 * Num ambiente real o cliente seria redirecionado para o domínio do provedor
 * e o resultado chegaria via webhook (POST /payments/webhook — §17).
 */
import { onlyDigits } from '../lib/format';
import { uid } from '../lib/ids';
import type { PaymentMethod } from '../types/domain';
import { ApiError, delay } from './api';
import { orderService } from './orderService';

export interface CardData {
  numero: string;
  nome: string;
  validade: string;
  cvv: string;
}

function luhn(num: string): boolean {
  const d = onlyDigits(num);
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

export function validateCard(c: CardData): string | null {
  if (!luhn(c.numero)) return 'Número de cartão inválido.';
  if (c.nome.trim().length < 3) return 'Informe o nome impresso no cartão.';
  const m = /^(\d{2})\/(\d{2})$/.exec(c.validade);
  if (!m) return 'Validade no formato MM/AA.';
  const exp = new Date(2000 + Number(m[2]), Number(m[1]), 0, 23, 59);
  if (Number(m[1]) < 1 || Number(m[1]) > 12 || exp < new Date()) return 'Cartão vencido.';
  if (!/^\d{3,4}$/.test(c.cvv)) return 'CVV inválido.';
  return null;
}

/** Cartões de teste: final 0002 sempre recusa. */
export const TEST_CARDS = {
  aprovado: '4111 1111 1111 1111',
  recusado: '4000 0000 0000 0002',
};

export const paymentGateway = {
  async payWithCard(sessionId: string, card: CardData) {
    const err = validateCard(card);
    if (err) throw new ApiError('VALIDATION', err);
    await delay(1500);
    const declined = onlyDigits(card.numero).endsWith('0002');
    return orderService.confirmPayment(sessionId, {
      approved: !declined,
      transacaoId: uid('txn'),
      metodo: 'cartao',
      motivo: declined ? 'Transação não autorizada pelo emissor.' : undefined,
    });
  },

  async payWithPix(sessionId: string, approved: boolean) {
    await delay(1200);
    return orderService.confirmPayment(sessionId, {
      approved,
      transacaoId: uid('txn'),
      metodo: 'pix' as PaymentMethod,
      motivo: approved ? undefined : 'PIX não confirmado.',
    });
  },
};
