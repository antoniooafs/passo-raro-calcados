/** RF12 — relatórios; RF13 — usuários; configurações de demonstração. */
import type { OrderStatus, PublicUser } from '../types/domain';
import { delay } from './api';
import { requireUser, toPublic } from './authService';
import { db } from './db';
import { imageStore } from './imageStore';
import { stockOf } from './productService';
import { sweepReservations } from './reservationService';
import { seed } from './seed';

export interface Summary {
  receita: number;
  pedidos: number;
  ticketMedio: number;
  pedidosPorStatus: Partial<Record<OrderStatus, number>>;
  produtosAtivos: number;
  colecionaveisDisponiveis: number;
  reservasAtivas: { produto: string; cliente: string; expiraEm: string }[];
  estoqueBaixo: { id: string; nome: string; estoque: number }[];
  maisVendidos: { id: string; nome: string; vendidos: number }[];
  vendasPorDia: { dia: string; total: number }[];
  clientes: number;
  verificacoesPendentes: number;
}

export const adminService = {
  async summary(): Promise<Summary> {
    requireUser(['admin', 'funcionario']);
    await delay(150);
    sweepReservations();
    const orders = db.get('orders').filter((o) => o.status !== 'cancelado' && o.status !== 'recusado');
    const products = db.get('products');
    const users = db.get('users');
    const receita = orders.reduce((a, o) => a + o.total, 0);
    const pedidosPorStatus: Summary['pedidosPorStatus'] = {};
    db.get('orders').forEach((o) => {
      pedidosPorStatus[o.status] = (pedidosPorStatus[o.status] ?? 0) + 1;
    });
    const now = Date.now();
    const reservasAtivas = db
      .get('reservations')
      .filter((r) => r.status === 'ativa' && Date.parse(r.expiraEm) > now)
      .map((r) => ({
        produto: products.find((p) => p.id === r.productId)?.nome ?? '—',
        cliente: users.find((u) => u.id === r.userId)?.nome ?? '—',
        expiraEm: r.expiraEm,
      }));
    const dias: Summary['vendasPorDia'] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now - i * 86_400_000).toISOString().slice(0, 10);
      dias.push({ dia: d, total: orders.filter((o) => o.criadoEm.slice(0, 10) === d).reduce((a, o) => a + o.total, 0) });
    }
    return {
      receita,
      pedidos: orders.length,
      ticketMedio: orders.length ? receita / orders.length : 0,
      pedidosPorStatus,
      produtosAtivos: products.filter((p) => p.status === 'ativo').length,
      colecionaveisDisponiveis: products.filter((p) => p.kind === 'colecionavel' && p.status === 'ativo').length,
      reservasAtivas,
      estoqueBaixo: products
        .filter((p) => p.kind === 'novo' && p.status === 'ativo' && stockOf(p) <= 5)
        .map((p) => ({ id: p.id, nome: p.nome, estoque: stockOf(p) }))
        .sort((a, b) => a.estoque - b.estoque),
      maisVendidos: [...products]
        .sort((a, b) => b.vendidos - a.vendidos)
        .slice(0, 5)
        .map((p) => ({ id: p.id, nome: p.nome, vendidos: p.vendidos })),
      vendasPorDia: dias,
      clientes: users.filter((u) => u.role === 'cliente').length,
      verificacoesPendentes: users.filter((u) => u.role === 'cliente' && u.verificacao.status !== 'verificado').length,
    };
  },

  async users(): Promise<PublicUser[]> {
    requireUser(['admin']);
    await delay(150);
    return db
      .get('users')
      .map(toPublic)
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  },

  getSettings() {
    return db.get('settings');
  },

  async setDemoShortReservation(on: boolean): Promise<void> {
    requireUser(['admin']);
    db.update('settings', (s) => ({ ...s, demoShortReservation: on }));
  },

  /** Restaura os dados de demonstração (apaga tudo, inclusive sessões). */
  async resetDemo(): Promise<void> {
    requireUser(['admin']);
    db.clearAll();
    try {
      await imageStore.clear();
    } catch {
      /* IndexedDB indisponível */
    }
    await seed(true);
  },
};
