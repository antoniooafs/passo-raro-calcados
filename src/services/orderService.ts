/**
 * RF07 / UC06 — Checkout, sessão de pagamento e pedidos. RF11 — operação de pedidos.
 */
import { MSG, ORDER_FLOW, UFS } from '../config';
import { onlyDigits } from '../lib/format';
import { uid } from '../lib/ids';
import { isAdult, type Errors } from '../lib/validators';
import type { Address, CheckoutSession, Order, OrderItem, OrderStatus, PaymentMethod, User, WearConsent } from '../types/domain';
import { ApiError, delay } from './api';
import { requireUser } from './authService';
import { buildCartView, removeFromCart, type CartView } from './cartService';
import { db, withLock } from './db';
import { addHistory } from './historyService';
import { activeReservation, convertUnsafe, isUnique, reserveUnsafe, sweepReservations } from './reservationService';

export function validateAddress(a: Address): Errors<keyof Address> {
  const e: Errors<keyof Address> = {};
  if (a.destinatario.trim().length < 3) e.destinatario = 'Informe o destinatário.';
  if (onlyDigits(a.cep).length !== 8) e.cep = 'CEP deve ter 8 dígitos.';
  if (a.logradouro.trim().length < 3) e.logradouro = 'Informe o logradouro.';
  if (!a.numero.trim()) e.numero = 'Informe o número.';
  if (a.bairro.trim().length < 2) e.bairro = 'Informe o bairro.';
  if (a.cidade.trim().length < 2) e.cidade = 'Informe a cidade.';
  if (!UFS.includes(a.uf)) e.uf = 'Selecione a UF.';
  return e;
}

/** RN05 + RE01 — apenas clientes verificados e maiores de idade compram. */
function assertCanBuy(user: User): void {
  if (!isAdult(user.dataNascimento)) throw new ApiError('UNDERAGE', MSG.MENOR);
  if (user.verificacao.status !== 'verificado') throw new ApiError('IDENTITY_REQUIRED', MSG.VERIFICACAO);
}

function nextOrderNumber(): string {
  const s = db.update('settings', (st) => ({ ...st, orderSeq: st.orderSeq + 1 }));
  return `PR-${new Date().getFullYear()}-${String(s.orderSeq).padStart(6, '0')}`;
}

export const orderService = {
  /**
   * Passo 1–2 do UC06: "Finalizar Pedido" garante a reserva de cada item único
   * (recria se expirou e o par estiver livre) e revalida o estoque dos novos.
   */
  async prepareCheckout(): Promise<CartView> {
    const user = requireUser(['cliente']);
    assertCanBuy(user);
    await delay();
    return withLock('reservas', () => {
      sweepReservations();
      const view = buildCartView(user);
      if (!view.lines.length) throw new ApiError('VALIDATION', 'Seu carrinho está vazio.');
      for (const l of view.lines) {
        if (isUnique(l.product)) reserveUnsafe(user, l.product.id);
        else if (l.product.status !== 'ativo' || l.item.quantidade > l.disponivelNoTamanho)
          throw new ApiError('OUT_OF_STOCK', `${l.product.nome} (tam. ${l.item.tamanho}): ${MSG.INDISPONIVEL}`);
      }
      return buildCartView(user);
    });
  },

  /** Passos 4–7: consentimento (RN03), endereço e redirecionamento ao gateway. */
  async createCheckoutSession(endereco: Address, consentProductIds: string[]): Promise<CheckoutSession> {
    const user = requireUser(['cliente']);
    assertCanBuy(user);
    await delay();
    sweepReservations();
    const view = buildCartView(user);
    if (!view.lines.length) throw new ApiError('VALIDATION', 'Seu carrinho está vazio.');

    const addrErrors = validateAddress(endereco);
    if (Object.keys(addrErrors).length) throw new ApiError('VALIDATION', 'Endereço incompleto.', { errors: addrErrors });

    const consentimentos: WearConsent[] = [];
    const reservationIds: string[] = [];
    for (const l of view.lines) {
      if (!isUnique(l.product)) continue;
      if (!consentProductIds.includes(l.product.id)) throw new ApiError('CONSENT_REQUIRED', MSG.CONSENTIMENTO);
      if (!l.reservation) throw new ApiError('RESERVATION_EXPIRED', MSG.EXPIRADO);
      reservationIds.push(l.reservation.id);
      consentimentos.push({
        productId: l.product.id,
        nome: l.product.nome,
        grau: l.product.grauDesgaste!,
        estadoFisico: l.product.estadoFisico,
        aceitoEm: new Date().toISOString(),
      });
    }

    const itens: OrderItem[] = view.lines.map((l) => ({
      productId: l.product.id,
      nome: l.product.nome,
      marca: l.product.marca,
      tamanho: l.item.tamanho,
      quantidade: l.item.quantidade,
      precoUnitario: l.product.preco,
      kind: l.product.kind,
      grauDesgaste: l.product.grauDesgaste,
      foto: l.product.fotos[0]?.src ?? '',
    }));

    const session: CheckoutSession = {
      id: uid('chk'),
      userId: user.id,
      itens,
      endereco: { ...endereco, cep: onlyDigits(endereco.cep) },
      consentimentos,
      subtotal: view.subtotal,
      frete: view.frete,
      total: view.total,
      criadaEm: new Date().toISOString(),
      reservationIds,
      expiraEm: view.earliestExpiry,
      status: 'aberta',
    };
    db.update('checkouts', (rows) => [...rows.filter((s) => !(s.userId === user.id && s.status === 'aberta')), session]);
    return session;
  },

  async getCheckoutSession(id: string): Promise<CheckoutSession> {
    const user = requireUser(['cliente']);
    sweepReservations();
    const s = db.get('checkouts').find((x) => x.id === id && x.userId === user.id);
    if (!s) throw new ApiError('NOT_FOUND', 'Sessão de pagamento não encontrada.');
    return s;
  },

  /**
   * Retorno do Sistema de Pagamento (passos 8–9). Atômico: revalida reservas e estoque,
   * marca itens únicos como vendidos e cria o pedido.
   */
  async confirmPayment(
    sessionId: string,
    result: { approved: boolean; transacaoId: string; metodo: PaymentMethod; motivo?: string },
  ): Promise<{ session: CheckoutSession; order?: Order }> {
    const user = requireUser(['cliente']);
    return withLock('reservas', () => {
      sweepReservations();
      const session = db.get('checkouts').find((s) => s.id === sessionId && s.userId === user.id);
      if (!session) throw new ApiError('NOT_FOUND', 'Sessão de pagamento não encontrada.');
      if (session.status === 'expirada') throw new ApiError('RESERVATION_EXPIRED', MSG.EXPIRADO);
      if (session.status === 'paga') {
        const order = db.get('orders').find((o) => o.id === session.orderId);
        return { session, order };
      }
      if (session.status !== 'aberta') throw new ApiError('CONFLICT', 'Sessão de pagamento encerrada.');

      const setStatus = (status: CheckoutSession['status'], extra: Partial<CheckoutSession> = {}) => {
        const next = { ...session, status, ...extra };
        db.update('checkouts', (rows) => rows.map((s) => (s.id === sessionId ? next : s)));
        return next;
      };

      if (!result.approved) {
        return { session: setStatus('recusada') };
      }

      // Revalidação final.
      const products = db.get('products');
      for (const it of session.itens) {
        const p = products.find((x) => x.id === it.productId);
        if (!p || p.status !== 'ativo') throw new ApiError('OUT_OF_STOCK', `${it.nome}: ${MSG.INDISPONIVEL}`);
        if (isUnique(p)) {
          const r = activeReservation(p.id);
          if (!r || r.userId !== user.id) {
            setStatus('expirada');
            throw new ApiError('RESERVATION_EXPIRED', MSG.EXPIRADO);
          }
        } else {
          const q = p.tamanhos.find((t) => t.tamanho === it.tamanho)?.quantidade ?? 0;
          if (q < it.quantidade) throw new ApiError('OUT_OF_STOCK', `${it.nome} (tam. ${it.tamanho}): ${MSG.INDISPONIVEL}`);
        }
      }

      const now = new Date().toISOString();
      const order: Order = {
        id: uid('ord'),
        numero: nextOrderNumber(),
        userId: user.id,
        itens: session.itens,
        subtotal: session.subtotal,
        frete: session.frete,
        total: session.total,
        endereco: session.endereco,
        consentimentos: session.consentimentos,
        status: 'pago',
        pagamento: { transacaoId: result.transacaoId, metodo: result.metodo, aprovadoEm: now },
        historico: [
          { status: 'aguardando_pagamento', em: session.criadaEm },
          { status: 'pago', em: now },
        ],
        criadoEm: now,
      };

      db.update('products', (rows) =>
        rows.map((p) => {
          const its = session.itens.filter((i) => i.productId === p.id);
          if (!its.length) return p;
          const sold = its.reduce((a, i) => a + i.quantidade, 0);
          const tamanhos = p.tamanhos.map((t) => {
            const i = its.find((x) => x.tamanho === t.tamanho);
            return i ? { ...t, quantidade: t.quantidade - i.quantidade } : t;
          });
          // RN01: item único vendido sai do catálogo definitivamente.
          return { ...p, tamanhos, vendidos: p.vendidos + sold, atualizadoEm: now, status: isUnique(p) ? ('vendido' as const) : p.status };
        }),
      );
      session.itens.forEach((i) =>
        addHistory(i.productId, 'venda', `Vendido — pedido ${order.numero} (tam. ${i.tamanho}, ${i.quantidade} un.).`, user.id),
      );
      convertUnsafe(session.reservationIds);
      db.update('orders', (rows) => [...rows, order]);
      removeFromCart(user.id, session.itens);
      return { session: setStatus('paga', { orderId: order.id }), order };
    });
  },

  async myOrders(): Promise<Order[]> {
    const user = requireUser(['cliente']);
    await delay(150);
    return db
      .get('orders')
      .filter((o) => o.userId === user.id)
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  },

  async get(id: string): Promise<Order> {
    const user = requireUser();
    await delay(120);
    const o = db.get('orders').find((x) => x.id === id);
    if (!o || (user.role === 'cliente' && o.userId !== user.id)) throw new ApiError('NOT_FOUND', 'Pedido não encontrado.');
    return o;
  },

  // ---------------- Operação (Funcionário/Admin) ----------------

  async adminList(status?: OrderStatus | ''): Promise<(Order & { cliente: string })[]> {
    requireUser(['admin', 'funcionario']);
    await delay(150);
    const users = db.get('users');
    return db
      .get('orders')
      .filter((o) => !status || o.status === status)
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
      .map((o) => ({ ...o, cliente: users.find((u) => u.id === o.userId)?.nome ?? '—' }));
  },

  async advance(id: string): Promise<Order> {
    const staff = requireUser(['admin', 'funcionario']);
    await delay(150);
    const o = db.get('orders').find((x) => x.id === id);
    if (!o) throw new ApiError('NOT_FOUND', 'Pedido não encontrado.');
    const idx = ORDER_FLOW.indexOf(o.status);
    if (idx < 0 || idx === ORDER_FLOW.length - 1) throw new ApiError('CONFLICT', 'Este pedido não pode avançar.');
    const status = ORDER_FLOW[idx + 1];
    const next: Order = { ...o, status, historico: [...o.historico, { status, em: new Date().toISOString(), por: staff.nome }] };
    db.update('orders', (rows) => rows.map((x) => (x.id === id ? next : x)));
    return next;
  },

  /** Cancelamento devolve estoque e reativa itens únicos. */
  async cancel(id: string): Promise<Order> {
    const admin = requireUser(['admin']);
    await delay(150);
    const o = db.get('orders').find((x) => x.id === id);
    if (!o) throw new ApiError('NOT_FOUND', 'Pedido não encontrado.');
    if (!['pago', 'em_separacao'].includes(o.status)) throw new ApiError('CONFLICT', 'Somente pedidos pagos ou em separação podem ser cancelados.');
    db.update('products', (rows) =>
      rows.map((p) => {
        const its = o.itens.filter((i) => i.productId === p.id);
        if (!its.length) return p;
        const tamanhos = p.tamanhos.map((t) => {
          const i = its.find((x) => x.tamanho === t.tamanho);
          return i ? { ...t, quantidade: t.quantidade + i.quantidade } : t;
        });
        const sold = its.reduce((a, i) => a + i.quantidade, 0);
        return { ...p, tamanhos, vendidos: Math.max(0, p.vendidos - sold), status: 'ativo' as const, atualizadoEm: new Date().toISOString() };
      }),
    );
    o.itens.forEach((i) => addHistory(i.productId, 'reativacao', `Pedido ${o.numero} cancelado; item devolvido ao estoque.`, admin.id));
    const next: Order = { ...o, status: 'cancelado', historico: [...o.historico, { status: 'cancelado', em: new Date().toISOString(), por: admin.nome }] };
    db.update('orders', (rows) => rows.map((x) => (x.id === id ? next : x)));
    return next;
  },
};
