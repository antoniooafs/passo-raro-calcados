/** Dados de demonstração criados no primeiro acesso (ESPECIFICACAO.md §24). */
import { generateCpf } from '../lib/cpf';
import { uid } from '../lib/ids';
import { shoeSvg, type ShoePalette } from '../lib/shoeArt';
import type { Order, PhotoAngle, Product, ProductKind, ShapeFit, SizeStock, User, WearGrade } from '../types/domain';
import { authService } from './authService';
import { db } from './db';

const SEED_VERSION = 3;

interface SeedProduct {
  nome: string;
  marca: string;
  linha: string;
  data: string;
  forma: ShapeFit;
  kind: ProductKind;
  preco: number;
  vendidos: number;
  palette: ShoePalette;
  grau?: WearGrade;
  estado?: string;
  tamanhos: SizeStock[];
  descricao: string;
  status?: Product['status'];
}

const P = (upper: string, accent: string, sole = '#fafaf9', bg = '#e7e5e4'): ShoePalette => ({ upper, accent, sole, bg });

const SEED: SeedProduct[] = [
  { nome: 'Air Jordan 1 Retro High OG "Chicago"', marca: 'Nike', linha: 'Air Jordan 1', data: '2015-05-30', forma: 'normal', kind: 'colecionavel', grau: 'VNDS', preco: 8900, vendidos: 0, palette: P('#fafafa', '#dc2626', '#fafafa', '#fee2e2'), tamanhos: [{ tamanho: 42, quantidade: 1 }], estado: 'Usado duas vezes em ambiente interno. Sem vincos aparentes, solado limpo, acompanha caixa original e cadarços extras.', descricao: 'Um dos colorways mais icônicos da história. Couro premium, Swoosh preto e logo Wings no colarinho.' },
  { nome: 'Yeezy Boost 350 V2 "Zebra"', marca: 'Adidas', linha: 'Yeezy Boost 350', data: '2017-02-25', forma: 'pequena', kind: 'colecionavel', grau: '8', preco: 2400, vendidos: 0, palette: P('#f5f5f4', '#18181b', '#fafaf9', '#f4f4f5'), tamanhos: [{ tamanho: 41, quantidade: 1 }], estado: 'Vincos leves no cabedal Primeknit, solado Boost com leve amarelado e desgaste no calcanhar. Palmilha com marcas de uso.', descricao: 'Primeknit listrado com a inscrição SPLY-350 em vermelho e solado Boost translúcido.' },
  { nome: 'Dunk Low "Panda"', marca: 'Nike', linha: 'Dunk Low', data: '2021-03-10', forma: 'normal', kind: 'novo', preco: 899.9, vendidos: 128, palette: P('#fafafa', '#171717', '#fafafa', '#f4f4f5'), tamanhos: [{ tamanho: 38, quantidade: 4 }, { tamanho: 39, quantidade: 6 }, { tamanho: 40, quantidade: 8 }, { tamanho: 41, quantidade: 7 }, { tamanho: 42, quantidade: 5 }, { tamanho: 43, quantidade: 3 }], descricao: 'Couro liso preto e branco, o clássico do basquete universitário dos anos 80 em versão casual.' },
  { nome: 'Air Max 90 "Infrared"', marca: 'Nike', linha: 'Air Max 90', data: '2020-03-26', forma: 'normal', kind: 'novo', preco: 1099.9, vendidos: 64, palette: P('#e5e7eb', '#ef4444', '#fafafa', '#f3f4f6'), tamanhos: [{ tamanho: 39, quantidade: 2 }, { tamanho: 40, quantidade: 3 }, { tamanho: 41, quantidade: 4 }, { tamanho: 42, quantidade: 4 }, { tamanho: 43, quantidade: 2 }, { tamanho: 44, quantidade: 1 }], descricao: 'Unidade Air visível, camurça e mesh com detalhes Infrared.' },
  { nome: 'Samba OG', marca: 'Adidas', linha: 'Samba', data: '2023-01-15', forma: 'grande', kind: 'novo', preco: 699.99, vendidos: 210, palette: P('#fafafa', '#111827', '#b45309', '#f5f5f4'), tamanhos: [{ tamanho: 36, quantidade: 5 }, { tamanho: 37, quantidade: 6 }, { tamanho: 38, quantidade: 6 }, { tamanho: 39, quantidade: 7 }, { tamanho: 40, quantidade: 8 }, { tamanho: 41, quantidade: 6 }, { tamanho: 42, quantidade: 4 }], descricao: 'Ícone do futsal com biqueira em camurça e solado de borracha natural.' },
  { nome: 'Gazelle Indoor "Blue Fusion"', marca: 'Adidas', linha: 'Gazelle', data: '2024-04-02', forma: 'normal', kind: 'novo', preco: 749.99, vendidos: 85, palette: P('#1d4ed8', '#fafafa', '#a16207', '#dbeafe'), tamanhos: [{ tamanho: 37, quantidade: 3 }, { tamanho: 38, quantidade: 4 }, { tamanho: 39, quantidade: 4 }, { tamanho: 40, quantidade: 2 }, { tamanho: 41, quantidade: 1 }], descricao: 'Camurça azul vibrante, três listras brancas e solado translúcido.' },
  { nome: '550 "White Green"', marca: 'New Balance', linha: '550', data: '2021-06-18', forma: 'normal', kind: 'novo', preco: 949.99, vendidos: 97, palette: P('#fafafa', '#15803d', '#fafafa', '#dcfce7'), tamanhos: [{ tamanho: 39, quantidade: 3 }, { tamanho: 40, quantidade: 5 }, { tamanho: 41, quantidade: 5 }, { tamanho: 42, quantidade: 4 }, { tamanho: 43, quantidade: 3 }], descricao: 'Retrô de basquete de 1989 relançado, couro branco com detalhes verdes.' },
  { nome: '990v3 "Made in USA" Grey', marca: 'New Balance', linha: '990', data: '2012-09-01', forma: 'grande', kind: 'colecionavel', grau: '7', preco: 1350, vendidos: 0, palette: P('#9ca3af', '#6b7280', '#f5f5f4', '#e5e7eb'), tamanhos: [{ tamanho: 43, quantidade: 1 }], estado: 'Vincos visíveis na biqueira, camurça com leve desbotamento, solado com desgaste moderado no calcanhar externo. Sem rasgos.', descricao: 'Clássico de corrida fabricado nos EUA, camurça e mesh cinza.' },
  { nome: 'Chuck 70 Hi "Parchment"', marca: 'Converse', linha: 'Chuck 70', data: '2018-01-20', forma: 'grande', kind: 'novo', preco: 549.99, vendidos: 150, palette: P('#f5f0e1', '#111827', '#fef3c7', '#fefce8'), tamanhos: [{ tamanho: 35, quantidade: 4 }, { tamanho: 36, quantidade: 5 }, { tamanho: 37, quantidade: 6 }, { tamanho: 38, quantidade: 6 }, { tamanho: 39, quantidade: 5 }, { tamanho: 40, quantidade: 4 }, { tamanho: 41, quantidade: 3 }, { tamanho: 42, quantidade: 2 }], descricao: 'Lona premium, biqueira envernizada e palmilha OrthoLite.' },
  { nome: 'Old Skool "Black/White"', marca: 'Vans', linha: 'Old Skool', data: '2019-05-05', forma: 'normal', kind: 'novo', preco: 449.99, vendidos: 180, palette: P('#18181b', '#fafafa', '#fafafa', '#e4e4e7'), tamanhos: [{ tamanho: 36, quantidade: 6 }, { tamanho: 37, quantidade: 6 }, { tamanho: 38, quantidade: 7 }, { tamanho: 39, quantidade: 8 }, { tamanho: 40, quantidade: 8 }, { tamanho: 41, quantidade: 7 }, { tamanho: 42, quantidade: 6 }, { tamanho: 43, quantidade: 4 }, { tamanho: 44, quantidade: 2 }], descricao: 'Skate clássico com a Sidestripe icônica, camurça e lona.' },
  { nome: 'Air Jordan 4 Retro "Bred"', marca: 'Nike', linha: 'Air Jordan 4', data: '2019-05-04', forma: 'normal', kind: 'colecionavel', grau: 'DS', preco: 4200, vendidos: 0, palette: P('#18181b', '#dc2626', '#f5f5f4', '#e4e4e7'), tamanhos: [{ tamanho: 41, quantidade: 1 }], estado: 'Deadstock: nunca usado, com etiqueta de papel, caixa original e papel de seda. Sem amarelamento.', descricao: 'Nubuck preto com cimento cinza e detalhes em vermelho fogo. Nike Air no calcanhar.' },
  { nome: 'Air Jordan 1 Low "Travis Scott Mocha"', marca: 'Nike', linha: 'Air Jordan 1', data: '2019-07-20', forma: 'normal', kind: 'colecionavel', grau: '9', preco: 7600, vendidos: 0, palette: P('#78350f', '#fafaf9', '#fef3c7', '#fef3c7'), tamanhos: [{ tamanho: 40, quantidade: 1 }], estado: 'Usado poucas vezes. Leves sinais no solado, cabedal sem vincos, Swoosh invertido íntegro. Caixa original danificada no canto.', descricao: 'Swoosh invertido, camurça mocha e etiqueta especial na lingueta.' },
  { nome: 'Forum Low "Cloud White"', marca: 'Adidas', linha: 'Forum', data: '2022-08-11', forma: 'normal', kind: 'novo', preco: 599.99, vendidos: 40, palette: P('#fafafa', '#2563eb', '#fafafa', '#e0f2fe'), tamanhos: [{ tamanho: 39, quantidade: 2 }, { tamanho: 40, quantidade: 2 }, { tamanho: 41, quantidade: 1 }], descricao: 'Basquete dos anos 80 com a tira no tornozelo e couro texturizado.' },
  { nome: 'Gel-Kayano 14 "Cream Black"', marca: 'Asics', linha: 'Gel-Kayano', data: '2023-03-14', forma: 'pequena', kind: 'novo', preco: 1199.99, vendidos: 58, palette: P('#f5f0e1', '#111827', '#f5f5f4', '#fafaf9'), tamanhos: [{ tamanho: 38, quantidade: 2 }, { tamanho: 39, quantidade: 3 }, { tamanho: 40, quantidade: 3 }, { tamanho: 41, quantidade: 2 }, { tamanho: 42, quantidade: 2 }], descricao: 'Estética de corrida Y2K com tecnologia GEL e overlays metálicos.' },
  { nome: 'Air Force 1 "Off-White MCA"', marca: 'Nike', linha: 'Air Force 1', data: '2019-07-09', forma: 'grande', kind: 'colecionavel', grau: '6', preco: 3100, vendidos: 0, palette: P('#fafafa', '#38bdf8', '#fafafa', '#e0f2fe'), tamanhos: [{ tamanho: 44, quantidade: 1 }], estado: 'Desgaste acentuado: vincos profundos, solado gasto na ponta, leve descoloração azul. Zip-tie original ausente. Vendido como está.', descricao: 'Colaboração com texto em Helvetica e Swoosh costurado, edição Museum of Contemporary Art.' },
  { nome: 'Superstar "Core Black"', marca: 'Adidas', linha: 'Superstar', data: '2020-10-01', forma: 'normal', kind: 'novo', preco: 499.99, vendidos: 132, palette: P('#fafafa', '#171717', '#fafafa', '#f4f4f5'), tamanhos: [{ tamanho: 36, quantidade: 0 }, { tamanho: 37, quantidade: 0 }, { tamanho: 38, quantidade: 0 }], descricao: 'Biqueira em concha e três listras serrilhadas. (Esgotado — demonstra item fora de estoque.)' },
  { nome: 'Air Jordan 11 Retro "Concord"', marca: 'Nike', linha: 'Air Jordan 11', data: '2018-12-08', forma: 'normal', kind: 'colecionavel', grau: '8', preco: 2900, vendidos: 1, status: 'vendido', palette: P('#fafafa', '#1e1b4b', '#e0e7ff', '#eef2ff'), tamanhos: [{ tamanho: 42, quantidade: 0 }], estado: 'Verniz com vincos leves, solado translúcido levemente amarelado. Vendido — demonstra par único já vendido.', descricao: 'Verniz preto, cabedal em mesh branco e solado translúcido.' },
];

const NEW_ANGLES: PhotoAngle[] = ['lateral', 'lateral_interna', 'superior', 'solado'];
const COLL_ANGLES: PhotoAngle[] = ['lateral', 'lateral_interna', 'palmilha', 'solado', 'superior', 'caixa'];

function buildProduct(s: SeedProduct, i: number, now: Date): Product {
  const angles = s.kind === 'novo' ? NEW_ANGLES : COLL_ANGLES;
  const created = new Date(now.getTime() - (SEED.length - i) * 86_400_000).toISOString();
  return {
    id: `prd_seed_${String(i + 1).padStart(2, '0')}`,
    sku: `${s.kind === 'novo' ? 'NV' : 'CL'}-${String(i + 1).padStart(5, '0')}`,
    nome: s.nome,
    descricao: s.descricao,
    marca: s.marca,
    linha: s.linha,
    dataLancamento: s.data,
    anoLancamento: Number(s.data.slice(0, 4)),
    tamanhoForma: s.forma,
    kind: s.kind,
    tamanhos: s.tamanhos,
    grauDesgaste: s.grau,
    estadoFisico: s.estado ?? 'Novo, na caixa original, nunca usado.',
    fotos: angles.map((angle, k) => ({
      id: `pho_seed_${i}_${k}`,
      angle,
      src: shoeSvg(s.palette, angle, s.grau ?? 'DS'),
      width: 800,
      height: 800,
    })),
    preco: s.preco,
    vendidos: s.vendidos,
    status: s.status ?? 'ativo',
    criadoEm: created,
    atualizadoEm: created,
  };
}

export async function seed(force = false): Promise<void> {
  const settings = db.get('settings');
  if (!force && settings.seedVersion === SEED_VERSION && db.get('users').length) return;
  if (!force) db.clearAll();

  const now = new Date();
  const verified = (iso: string): User['verificacao'] => ({ status: 'verificado', telefoneVerificadoEm: iso, documentoValidadoEm: iso });
  const iso = now.toISOString();

  const users: User[] = await Promise.all([
    authService.createUserRaw({ nome: 'Ana Administradora', email: 'admin@passoraro.com', senha: 'Admin@123', cpf: generateCpf([5, 2, 9, 9, 8, 2, 2, 4, 7]), dataNascimento: '1988-04-12', telefone: '35999990001', role: 'admin', verificacao: verified(iso) }),
    authService.createUserRaw({ nome: 'Fábio Funcionário', email: 'funcionario@passoraro.com', senha: 'Func@1234', cpf: generateCpf([3, 1, 4, 1, 5, 9, 2, 6, 5]), dataNascimento: '1995-09-30', telefone: '35999990002', role: 'funcionario', verificacao: verified(iso) }),
    authService.createUserRaw({ nome: 'Carla Cliente', email: 'cliente@passoraro.com', senha: 'Cliente@123', cpf: generateCpf([2, 7, 1, 8, 2, 8, 1, 8, 2]), dataNascimento: '1999-01-21', telefone: '35999990003', role: 'cliente', verificacao: verified(iso) }),
    authService.createUserRaw({ nome: 'Bruno Comprador', email: 'cliente2@passoraro.com', senha: 'Cliente@123', cpf: generateCpf([1, 4, 1, 4, 2, 1, 3, 5, 6]), dataNascimento: '1992-06-07', telefone: '35999990004', role: 'cliente', verificacao: verified(iso) }),
    authService.createUserRaw({ nome: 'Diego Novato', email: 'novo@passoraro.com', senha: 'Cliente@123', cpf: generateCpf([6, 6, 2, 0, 7, 0, 0, 4, 1]), dataNascimento: '2001-11-02', telefone: '35999990005', role: 'cliente', verificacao: { status: 'pendente_sms' } }),
  ]);

  const products = SEED.map((s, i) => buildProduct(s, i, now));
  const carla = users[2];

  // Pedidos históricos para o painel (RF12).
  const sample = (pIdx: number, tamanho: number, daysAgo: number, status: Order['status'], seq: number): Order => {
    const p = products[pIdx];
    const when = new Date(now.getTime() - daysAgo * 86_400_000).toISOString();
    const subtotal = p.preco;
    const frete = subtotal >= 1000 ? 0 : 29.9;
    return {
      id: uid('ord'),
      numero: `PR-${now.getFullYear()}-${String(seq).padStart(6, '0')}`,
      userId: carla.id,
      itens: [{ productId: p.id, nome: p.nome, marca: p.marca, tamanho, quantidade: 1, precoUnitario: p.preco, kind: p.kind, grauDesgaste: p.grauDesgaste, foto: p.fotos[0].src }],
      subtotal,
      frete,
      total: subtotal + frete,
      endereco: { destinatario: carla.nome, cep: '37500903', logradouro: 'Av. BPS', numero: '1303', bairro: 'Pinheirinho', cidade: 'Itajubá', uf: 'MG' },
      consentimentos: p.kind === 'colecionavel' ? [{ productId: p.id, nome: p.nome, grau: p.grauDesgaste!, estadoFisico: p.estadoFisico, aceitoEm: when }] : [],
      status,
      pagamento: { transacaoId: uid('txn'), metodo: 'cartao', aprovadoEm: when },
      historico: [{ status: 'pago', em: when }],
      criadoEm: when,
    };
  };
  const orders = [
    sample(16, 42, 12, 'entregue', 1),
    sample(2, 40, 9, 'entregue', 2),
    sample(4, 38, 6, 'enviado', 3),
    sample(9, 39, 3, 'em_separacao', 4),
    sample(6, 41, 1, 'pago', 5),
  ];

  db.set('users', users);
  db.set('products', products);
  db.set('orders', orders);
  db.set(
    'history',
    products.flatMap((p) => {
      const base = [{ id: uid('his'), productId: p.id, em: p.criadoEm, tipo: 'cadastro' as const, descricao: 'Cadastrado na carga inicial do catálogo.', autorId: users[0].id }];
      const sold = orders.filter((o) => o.itens[0].productId === p.id);
      return [...base, ...sold.map((o) => ({ id: uid('his'), productId: p.id, em: o.criadoEm, tipo: 'venda' as const, descricao: `Vendido — pedido ${o.numero}.`, autorId: o.userId }))];
    }),
  );
  db.set('settings', { demoShortReservation: false, seedVersion: SEED_VERSION, orderSeq: orders.length });
}
