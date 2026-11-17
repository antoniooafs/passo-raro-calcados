import { beforeEach, describe, expect, it } from 'vitest';
import { MSG } from '../config';
import { setLatency } from './api';
import { authService } from './authService';
import { cartService } from './cartService';
import { db } from './db';
import { orderService } from './orderService';
import { paymentGateway, TEST_CARDS } from './paymentGateway';
import { productService } from './productService';
import { activeReservation, sweepReservations } from './reservationService';
import { seed } from './seed';

const AJ1 = 'prd_seed_01'; // colecionável único
const DUNK = 'prd_seed_03'; // novo com estoque
const ADDRESS = {
  destinatario: 'Carla Cliente', cep: '37500-903', logradouro: 'Av. BPS', numero: '1303',
  bairro: 'Pinheirinho', cidade: 'Itajubá', uf: 'MG',
};
const CARD = { numero: TEST_CARDS.aprovado, nome: 'CARLA CLIENTE', validade: '12/30', cvv: '123' };

async function loginAs(email: string) {
  await authService.logout();
  await authService.login(email, email.startsWith('cliente') ? 'Cliente@123' : 'Admin@123');
}

beforeEach(async () => {
  setLatency(false);
  db.useMemory();
  await seed(true);
});

describe('RN01 — reserva de item único', () => {
  it('concede exclusividade e mostra a mensagem de conflito ao segundo cliente', async () => {
    await loginAs('cliente@passoraro.com');
    await cartService.add(AJ1, 42);
    expect(activeReservation(AJ1)).toBeTruthy();

    await loginAs('cliente2@passoraro.com');
    await expect(cartService.add(AJ1, 42)).rejects.toThrow(MSG.CONFLITO);

    // Item reservado some do catálogo para os demais clientes.
    const list = await productService.list();
    expect(list.some((i) => i.product.id === AJ1)).toBe(false);
  });

  it('expira após 15 minutos, remove do carrinho e libera para outro cliente', async () => {
    await loginAs('cliente@passoraro.com');
    await cartService.add(AJ1, 42);
    sweepReservations(Date.now() + 15 * 60_000 + 1);
    expect((await cartService.get()).lines).toHaveLength(0);

    await loginAs('cliente2@passoraro.com');
    const view = await cartService.add(AJ1, 42);
    expect(view.lines[0].reservation).toBeTruthy();
  });

  it('bloqueia visitante não autenticado', async () => {
    await authService.logout();
    await expect(cartService.add(AJ1, 42)).rejects.toThrow(MSG.LOGIN_NECESSARIO);
  });
});

describe('UC06 — finalizar compra', () => {
  it('exige consentimento para colecionáveis (RN03)', async () => {
    await loginAs('cliente@passoraro.com');
    await cartService.add(AJ1, 42);
    await orderService.prepareCheckout();
    await expect(orderService.createCheckoutSession(ADDRESS, [])).rejects.toThrow(MSG.CONSENTIMENTO);
  });

  it('pagamento aprovado gera pedido e marca o par como vendido', async () => {
    await loginAs('cliente@passoraro.com');
    await cartService.add(AJ1, 42);
    await cartService.add(DUNK, 40, 2);
    await orderService.prepareCheckout();
    const session = await orderService.createCheckoutSession(ADDRESS, [AJ1]);
    const { order } = await paymentGateway.payWithCard(session.id, CARD);

    expect(order?.numero).toMatch(/^PR-\d{4}-\d{6}$/);
    expect(order?.consentimentos).toHaveLength(1);
    const aj1 = db.get('products').find((p) => p.id === AJ1)!;
    expect(aj1.status).toBe('vendido');
    const dunk = db.get('products').find((p) => p.id === DUNK)!;
    expect(dunk.tamanhos.find((t) => t.tamanho === 40)?.quantidade).toBe(6);
    expect((await cartService.get()).lines).toHaveLength(0);
    await expect(cartService.add(AJ1, 42)).rejects.toThrow(MSG.INDISPONIVEL);
  });

  it('pagamento recusado mantém a reserva', async () => {
    await loginAs('cliente@passoraro.com');
    await cartService.add(AJ1, 42);
    await orderService.prepareCheckout();
    const session = await orderService.createCheckoutSession(ADDRESS, [AJ1]);
    const res = await paymentGateway.payWithCard(session.id, { ...CARD, numero: TEST_CARDS.recusado });
    expect(res.session.status).toBe('recusada');
    expect(activeReservation(AJ1)).toBeTruthy();
  });

  it('cliente não verificado não finaliza compra (RN05)', async () => {
    await authService.logout();
    await authService.login('novo@passoraro.com', 'Cliente@123');
    await cartService.add(DUNK, 40);
    await expect(orderService.prepareCheckout()).rejects.toThrow(MSG.VERIFICACAO);
  });
});

describe('RNF01 — controle de acesso', () => {
  it('cliente não pode cadastrar produtos', async () => {
    await loginAs('cliente@passoraro.com');
    await expect(productService.adminList()).rejects.toThrow(MSG.SEM_PERMISSAO);
  });

  it('bloqueia o login após 5 tentativas em 1 minuto (RNF06)', async () => {
    await authService.logout();
    for (let i = 0; i < 5; i++) await expect(authService.login('cliente@passoraro.com', 'errada')).rejects.toThrow(MSG.LOGIN_INVALIDO);
    await expect(authService.login('cliente@passoraro.com', 'Cliente@123')).rejects.toThrow(/Muitas tentativas/);
  });
});
