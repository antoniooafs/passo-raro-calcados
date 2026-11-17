import type { PhotoAngle, ShapeFit, WearGrade, OrderStatus, VerificationStatus } from './types/domain';

/** Constantes de negócio centralizadas (ESPECIFICACAO.md §6, §8, §18). */
export const CONFIG = {
  STORE_NAME: 'Passo Raro',
  /** RN01 — duração da reserva exclusiva de itens únicos. */
  RESERVATION_MINUTES: 15,
  /** Modo demonstração: reduz a reserva para 1 minuto (ativado no painel admin). */
  DEMO_RESERVATION_MINUTES: 1,
  /** RNF06 — máximo de tentativas de login por janela. */
  LOGIN_MAX_ATTEMPTS: 5,
  LOGIN_WINDOW_MS: 60_000,
  /** RNF07 — meta de tempo de autenticação. */
  AUTH_TARGET_MS: 1000,
  SESSION_HOURS: 8,
  /** RE01 */
  MIN_AGE: 18,
  /** D1 — fotos mínimas por tipo. */
  MIN_PHOTOS_NOVO: 3,
  MIN_PHOTOS_COLECIONAVEL: 5,
  MAX_PHOTOS: 12,
  REQUIRED_ANGLES_COLECIONAVEL: ['palmilha', 'solado', 'lateral'] as PhotoAngle[],
  /** RNF02/RNF03 */
  PHOTO_MIN_DIMENSION: 800,
  PHOTO_MAX_DIMENSION: 2000,
  PHOTO_MAX_BYTES: 15 * 1024 * 1024,
  PHOTO_QUALITY: 0.85,
  PHOTO_TIMEOUT_MS: 60_000,
  PHOTO_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
  /** RNF04 — meta de tempo de cadastro de produto. */
  PRODUCT_FORM_TARGET_MS: 3 * 60_000,
  SMS_CODE_TTL_MS: 5 * 60_000,
  SMS_MAX_ATTEMPTS: 5,
  SMS_MAX_RESENDS: 3,
  DOC_MAX_BYTES: 10 * 1024 * 1024,
  FREE_SHIPPING_FROM: 1000,
  SHIPPING_FEE: 29.9,
  SIZES: [33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48],
  /** Latência simulada da "rede" (ms). */
  LATENCY: { min: 120, max: 380 },
} as const;

export const WEAR_SCALE: Record<WearGrade, { nome: string; criterio: string; tone: string }> = {
  DS: { nome: 'Deadstock', criterio: 'Nunca usado, caixa e etiquetas originais.', tone: 'emerald' },
  VNDS: { nome: 'Very Near Deadstock', criterio: 'Usado 1–2 vezes, sem marcas visíveis.', tone: 'teal' },
  '9': { nome: '9/10', criterio: 'Desgaste mínimo; leves sinais no solado.', tone: 'sky' },
  '8': { nome: '8/10', criterio: 'Vincos leves no cabedal; solado com desgaste leve.', tone: 'amber' },
  '7': { nome: '7/10', criterio: 'Vincos visíveis; desgaste moderado no solado e palmilha.', tone: 'orange' },
  '6': { nome: '6/10 ou menos', criterio: 'Desgaste acentuado; marcas, descoloração ou reparos.', tone: 'rose' },
};

// Ordem explícita: Object.keys colocaria as chaves numéricas ('6'..'9') antes de 'DS'.
export const WEAR_GRADES: WearGrade[] = ['DS', 'VNDS', '9', '8', '7', '6'];

export const SHAPE_LABEL: Record<ShapeFit, string> = {
  pequena: 'Forma pequena (peça ½ a 1 número acima)',
  normal: 'Forma normal (use seu número)',
  grande: 'Forma grande (peça ½ a 1 número abaixo)',
};

export const ANGLE_LABEL: Record<PhotoAngle, string> = {
  lateral: 'Lateral',
  lateral_interna: 'Lateral interna',
  frontal: 'Frontal',
  traseira: 'Traseira',
  superior: 'Superior',
  solado: 'Solado',
  palmilha: 'Palmilha',
  caixa: 'Caixa',
  detalhe: 'Detalhe',
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  aguardando_pagamento: 'Aguardando pagamento',
  pago: 'Pago',
  em_separacao: 'Em separação',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
  recusado: 'Pagamento recusado',
};

export const ORDER_FLOW: OrderStatus[] = ['pago', 'em_separacao', 'enviado', 'entregue'];

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  pendente_sms: 'Aguardando SMS',
  pendente_documento: 'Aguardando documento',
  em_analise: 'Documento em análise',
  verificado: 'Verificado',
  rejeitado: 'Rejeitado',
};

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

/** Mensagens padronizadas — ESPECIFICACAO.md §19. */
export const MSG = {
  CONFLITO:
    'Desculpe, este calçado acabou de ser reservado por outro cliente, aguarde seu tempo limite ou procure por outro produto em nosso catálogo.',
  EXPIRADO:
    'O tempo limite de 15 minutos da sua reserva foi excedido. O processo de compra deverá ser feito novamente do início.',
  CONSENTIMENTO:
    'Marcar a caixa de ciência do estado de conservação é obrigatório para a compra deste produto.',
  LOGIN_INVALIDO: 'E-mail ou senha incorretos.',
  LOGIN_BLOQUEADO: (s: number) => `Muitas tentativas de login. Aguarde ${s} segundos para tentar novamente.`,
  INDISPONIVEL: 'Este produto já foi vendido ou está fora de estoque.',
  MENOR: 'O cadastro e a compra são permitidos apenas para maiores de 18 anos.',
  LOGIN_NECESSARIO: 'Entre na sua conta para adicionar produtos ao carrinho ou comprar.',
  VERIFICACAO: 'Conclua a verificação de identidade para finalizar compras.',
  DATA_FUTURA: 'A data de lançamento não pode ser posterior à data atual.',
  CADASTRO_OK: 'Calçado cadastrado com sucesso.',
  SEM_PERMISSAO: 'Você não tem permissão para esta operação.',
} as const;
