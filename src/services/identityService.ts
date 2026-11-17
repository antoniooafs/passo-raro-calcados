/**
 * Serviço de Validação de Identidade (entidade externa do Modelo de Contexto — Lab03).
 * Simulado: SMS com código exibido em tela e validação automática de documento.
 * RF09 / RNF08 / RE01.
 */
import { CONFIG } from '../config';
import { randomDigits } from '../lib/ids';
import { isAdult } from '../lib/validators';
import type { PublicUser, User } from '../types/domain';
import { ApiError, delay } from './api';
import { requireUser, toPublic } from './authService';
import { db } from './db';

function patchUser(id: string, fn: (u: User) => User): User {
  let out!: User;
  db.update('users', (rows) =>
    rows.map((u) => {
      if (u.id !== id) return u;
      out = fn(u);
      return out;
    }),
  );
  return out;
}

/**
 * Confere CPF × data de nascimento junto à "base oficial".
 * Simulação: CPFs iniciados em 000 são tratados como divergentes.
 */
function cpfMatchesBirth(u: User): boolean {
  return !u.cpf.startsWith('000') && isAdult(u.dataNascimento);
}

export const identityService = {
  /** Envia (simula) o SMS. Retorna o código para exibição — no sistema real ele só chega ao celular. */
  async sendSms(): Promise<{ code: string; expiresAt: number }> {
    const u = requireUser();
    if (u.verificacao.status !== 'pendente_sms') throw new ApiError('CONFLICT', 'Telefone já verificado.');
    await delay(600);
    const prev = db.get('sms').find((s) => s.userId === u.id);
    if (prev && prev.resends >= CONFIG.SMS_MAX_RESENDS)
      throw new ApiError('RATE_LIMITED', 'Limite de reenvios atingido. Tente novamente mais tarde.');
    const row = {
      userId: u.id,
      code: randomDigits(6),
      expiresAt: Date.now() + CONFIG.SMS_CODE_TTL_MS,
      attempts: 0,
      resends: prev ? prev.resends + 1 : 0,
    };
    db.update('sms', (rows) => [...rows.filter((s) => s.userId !== u.id), row]);
    return { code: row.code, expiresAt: row.expiresAt };
  },

  async verifySms(code: string): Promise<PublicUser> {
    const u = requireUser();
    await delay();
    const row = db.get('sms').find((s) => s.userId === u.id);
    if (!row) throw new ApiError('VALIDATION', 'Solicite um código primeiro.');
    if (Date.now() > row.expiresAt) throw new ApiError('VALIDATION', 'Código expirado. Solicite um novo.');
    if (row.attempts >= CONFIG.SMS_MAX_ATTEMPTS)
      throw new ApiError('RATE_LIMITED', 'Muitas tentativas. Solicite um novo código.');
    if (row.code !== code.trim()) {
      db.update('sms', (rows) => rows.map((s) => (s.userId === u.id ? { ...s, attempts: s.attempts + 1 } : s)));
      throw new ApiError('VALIDATION', `Código incorreto. Restam ${CONFIG.SMS_MAX_ATTEMPTS - row.attempts - 1} tentativas.`);
    }
    db.update('sms', (rows) => rows.filter((s) => s.userId !== u.id));
    const updated = patchUser(u.id, (x) => ({
      ...x,
      verificacao: { ...x.verificacao, status: 'pendente_documento', telefoneVerificadoEm: new Date().toISOString() },
    }));
    return toPublic(updated);
  },

  /** Envia documento oficial para validação automática. */
  async submitDocument(file: File): Promise<PublicUser> {
    const u = requireUser();
    if (!['pendente_documento', 'rejeitado'].includes(u.verificacao.status))
      throw new ApiError('CONFLICT', 'Etapa de documento indisponível.');
    const okType = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type);
    if (!okType) throw new ApiError('VALIDATION', 'Envie uma imagem (JPEG/PNG/WebP) ou PDF do documento.');
    if (file.size > CONFIG.DOC_MAX_BYTES) throw new ApiError('VALIDATION', 'Documento maior que 10 MB.');

    patchUser(u.id, (x) => ({ ...x, verificacao: { ...x.verificacao, status: 'em_analise' } }));
    await delay(1800); // "análise automática"

    const approved = cpfMatchesBirth(u) && !/invalido|invalid/i.test(file.name);
    const updated = patchUser(u.id, (x) => ({
      ...x,
      verificacao: approved
        ? { ...x.verificacao, status: 'verificado', documentoValidadoEm: new Date().toISOString(), motivoRejeicao: undefined }
        : {
            ...x.verificacao,
            status: 'rejeitado',
            motivoRejeicao: 'Não foi possível confirmar o documento com o CPF e a data de nascimento informados.',
          },
    }));
    return toPublic(updated);
  },
};
