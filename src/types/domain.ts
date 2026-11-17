// Modelo de domínio — ESPECIFICACAO.md §12

export type Role = 'cliente' | 'funcionario' | 'admin';

export type VerificationStatus =
  | 'pendente_sms'
  | 'pendente_documento'
  | 'em_analise'
  | 'verificado'
  | 'rejeitado';

export interface User {
  id: string;
  nome: string;
  email: string;
  cpf: string;
  dataNascimento: string;
  telefone: string;
  role: Role;
  passwordHash: string;
  salt: string;
  verificacao: {
    status: VerificationStatus;
    telefoneVerificadoEm?: string;
    documentoValidadoEm?: string;
    motivoRejeicao?: string;
  };
  criadoEm: string;
}

/** Usuário sem dados sensíveis — o que as telas recebem. */
export type PublicUser = Omit<User, 'passwordHash' | 'salt'>;

export type ProductKind = 'novo' | 'colecionavel';
export type WearGrade = 'DS' | 'VNDS' | '9' | '8' | '7' | '6';
export type ShapeFit = 'pequena' | 'normal' | 'grande';
export type ProductStatus = 'ativo' | 'inativo' | 'vendido';
export type PhotoAngle =
  | 'lateral'
  | 'lateral_interna'
  | 'frontal'
  | 'traseira'
  | 'superior'
  | 'solado'
  | 'palmilha'
  | 'caixa'
  | 'detalhe';

export interface ProductPhoto {
  id: string;
  angle: PhotoAngle;
  /** URL (data:/http) ou referência `idb:<id>` para fotos enviadas (IndexedDB). */
  src: string;
  width: number;
  height: number;
  bytes?: number;
}

export interface SizeStock {
  tamanho: number;
  quantidade: number;
}

export interface Product {
  id: string;
  sku: string;
  nome: string;
  descricao: string;
  marca: string;
  linha: string;
  dataLancamento: string;
  anoLancamento: number;
  tamanhoForma: ShapeFit;
  kind: ProductKind;
  tamanhos: SizeStock[];
  grauDesgaste?: WearGrade;
  estadoFisico: string;
  fotos: ProductPhoto[];
  preco: number;
  vendidos: number;
  status: ProductStatus;
  criadoEm: string;
  atualizadoEm: string;
}

export type HistoryType =
  | 'cadastro'
  | 'edicao'
  | 'estoque'
  | 'reserva'
  | 'reserva_liberada'
  | 'reserva_expirada'
  | 'venda'
  | 'inativacao'
  | 'reativacao';

export interface ProductHistoryEntry {
  id: string;
  productId: string;
  em: string;
  tipo: HistoryType;
  descricao: string;
  autorId?: string;
}

export type ReservationStatus = 'ativa' | 'convertida' | 'expirada' | 'liberada';

export interface Reservation {
  id: string;
  productId: string;
  userId: string;
  criadaEm: string;
  expiraEm: string;
  status: ReservationStatus;
}

export interface CartItem {
  productId: string;
  tamanho: number;
  quantidade: number;
  adicionadoEm: string;
}

export interface Cart {
  userId: string;
  itens: CartItem[];
}

export interface Address {
  destinatario: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export interface WearConsent {
  productId: string;
  nome: string;
  grau: WearGrade;
  estadoFisico: string;
  aceitoEm: string;
}

export type OrderStatus =
  | 'aguardando_pagamento'
  | 'pago'
  | 'em_separacao'
  | 'enviado'
  | 'entregue'
  | 'cancelado'
  | 'recusado';

export interface OrderItem {
  productId: string;
  nome: string;
  marca: string;
  tamanho: number;
  quantidade: number;
  precoUnitario: number;
  kind: ProductKind;
  grauDesgaste?: WearGrade;
  foto: string;
}

export type PaymentMethod = 'cartao' | 'pix';

export interface Order {
  id: string;
  numero: string;
  userId: string;
  itens: OrderItem[];
  subtotal: number;
  frete: number;
  total: number;
  endereco: Address;
  consentimentos: WearConsent[];
  status: OrderStatus;
  pagamento: {
    transacaoId?: string;
    metodo: PaymentMethod;
    aprovadoEm?: string;
    motivoRecusa?: string;
  };
  historico: { status: OrderStatus; em: string; por?: string }[];
  criadoEm: string;
}

export interface CheckoutSession {
  id: string;
  userId: string;
  itens: OrderItem[];
  endereco: Address;
  consentimentos: WearConsent[];
  subtotal: number;
  frete: number;
  total: number;
  criadaEm: string;
  reservationIds: string[];
  /** Momento em que a primeira reserva expira — o gateway respeita esse limite. */
  expiraEm?: string;
  status: 'aberta' | 'paga' | 'recusada' | 'expirada';
  orderId?: string;
}
