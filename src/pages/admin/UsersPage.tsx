import { AdminPageHeader } from '../../components/layout';
import { Badge, PageLoader, type Tone } from '../../components/ui';
import { VERIFICATION_LABEL } from '../../config';
import { useAsync, useDbVersion, useDocumentTitle } from '../../hooks';
import { formatDate, maskCpf, maskPhone } from '../../lib/format';
import { ageOn } from '../../lib/validators';
import { adminService } from '../../services/adminService';
import type { Role, VerificationStatus } from '../../types/domain';

const ROLE_TONE: Record<Role, Tone> = { admin: 'rose', funcionario: 'violet', cliente: 'zinc' };
const VER_TONE: Record<VerificationStatus, Tone> = {
  verificado: 'emerald',
  pendente_sms: 'amber',
  pendente_documento: 'amber',
  em_analise: 'sky',
  rejeitado: 'rose',
};

/** RF13 — dados pessoais exibidos mascarados (§20). */
export function UsersPage() {
  useDocumentTitle('Usuários');
  const live = useDbVersion(['users']);
  const { data: users } = useAsync(() => adminService.users(), [live]);
  return (
    <>
      <AdminPageHeader title="Usuários" subtitle="CPF e telefone exibidos de forma mascarada." />
      {!users ? (
        <PageLoader />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base min-w-[760px]">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Perfil</th>
                <th>CPF</th>
                <th>Celular</th>
                <th>Idade</th>
                <th>Verificação</th>
                <th>Desde</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <p className="font-semibold">{u.nome}</p>
                    <p className="text-xs text-zinc-500">{u.email}</p>
                  </td>
                  <td>
                    <Badge tone={ROLE_TONE[u.role]} className="capitalize">
                      {u.role}
                    </Badge>
                  </td>
                  <td className="font-mono text-xs">{maskCpf(u.cpf)}</td>
                  <td className="font-mono text-xs">{maskPhone(u.telefone)}</td>
                  <td className="tabular-nums">{ageOn(u.dataNascimento)}</td>
                  <td>
                    <Badge tone={VER_TONE[u.verificacao.status]}>{VERIFICATION_LABEL[u.verificacao.status]}</Badge>
                  </td>
                  <td className="text-xs text-zinc-500">{formatDate(u.criadoEm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
