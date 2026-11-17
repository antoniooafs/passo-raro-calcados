import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, ButtonLink, Icon, Input, Spinner, cx, type IconName } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useCountdown, useDocumentTitle } from '../../hooks';
import { formatBytes, formatCountdown, maskPhone } from '../../lib/format';
import { intent } from '../../lib/intent';
import { errorMessage } from '../../services/api';
import { identityService } from '../../services/identityService';

const STEPS: { key: string; label: string; icon: IconName }[] = [
  { key: 'sms', label: 'Celular', icon: 'phone' },
  { key: 'doc', label: 'Documento', icon: 'id' },
  { key: 'ok', label: 'Concluído', icon: 'check' },
];

/** RF09 / RNF08 — confirmação de identidade (SMS + documento oficial). */
export function VerificationPage() {
  useDocumentTitle('Verificação de identidade');
  const { user, refresh } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [sms, setSms] = useState<{ code: string; expiresAt: string } | null>(null);
  const [code, setCode] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const smsLeft = useCountdown(sms?.expiresAt);

  if (!user) return null;
  if (user.role !== 'cliente')
    return (
      <div className="container-page py-16">
        <Alert tone="info">Contas administrativas não precisam de verificação.</Alert>
      </div>
    );

  const status = user.verificacao.status;
  const step = status === 'pendente_sms' ? 0 : status === 'verificado' ? 2 : 1;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const sendSms = () =>
    run(async () => {
      const r = await identityService.sendSms();
      setSms({ code: r.code, expiresAt: new Date(r.expiresAt).toISOString() });
      toast.push({ tone: 'info', title: 'SMS (simulado)', message: `Seu código Passo Raro é ${r.code}`, duration: 15000 });
    });

  const verify = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await identityService.verifySms(code);
      toast.success('Celular confirmado.');
    });
  };

  const sendDoc = (e: FormEvent) => {
    e.preventDefault();
    if (!file) return setError('Selecione o arquivo do documento.');
    void run(async () => {
      const u = await identityService.submitDocument(file);
      if (u.verificacao.status === 'verificado') toast.success('Identidade confirmada! Você já pode comprar.');
    });
  };

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="heading text-3xl">Verificação de identidade</h1>
      <p className="mt-2 text-zinc-600">
        Para proteger compras de alto valor, confirmamos que seu CPF corresponde à data de nascimento, validamos seu celular e seu documento oficial.
      </p>

      <ol className="my-8 flex items-center">
        {STEPS.map((s, i) => (
          <li key={s.key} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <span className={cx('flex size-10 items-center justify-center rounded-full border-2', i < step ? 'border-emerald-500 bg-emerald-500 text-white' : i === step ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-300 text-zinc-400')}>
                <Icon name={i < step ? 'check' : s.icon} className="size-4" />
              </span>
              <span className={cx('text-xs font-semibold', i <= step ? 'text-zinc-900' : 'text-zinc-400')}>{s.label}</span>
            </div>
            {i < STEPS.length - 1 && <div className={cx('mx-2 mb-5 h-0.5 flex-1', i < step ? 'bg-emerald-500' : 'bg-zinc-200')} />}
          </li>
        ))}
      </ol>

      <div className="card p-6">
        {error && <Alert tone="error" className="mb-4">{error}</Alert>}

        {status === 'pendente_sms' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold">Confirme seu celular</h2>
              <p className="text-sm text-zinc-600">Enviaremos um código de 6 dígitos para {maskPhone(user.telefone)}.</p>
            </div>
            {!sms ? (
              <Button onClick={sendSms} loading={busy}>
                <Icon name="phone" className="size-4" /> Enviar código por SMS
              </Button>
            ) : (
              <form onSubmit={verify} className="space-y-4">
                <Alert tone="info" title="Ambiente de demonstração">
                  O SMS é simulado. Código enviado: <strong className="font-mono tracking-widest">{sms.code}</strong>
                </Alert>
                <Input label="Código recebido" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="font-mono text-lg tracking-[.5em]" hint={smsLeft > 0 ? `Expira em ${formatCountdown(smsLeft)}` : 'Código expirado — solicite outro.'} />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" loading={busy} disabled={code.length !== 6}>
                    Confirmar
                  </Button>
                  <Button type="button" variant="ghost" onClick={sendSms} disabled={busy}>
                    Reenviar código
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}

        {(status === 'pendente_documento' || status === 'rejeitado' || status === 'em_analise') && (
          <form onSubmit={sendDoc} className="space-y-5">
            <div>
              <h2 className="text-lg font-bold">Envie seu documento oficial</h2>
              <p className="text-sm text-zinc-600">RG ou CNH (foto ou PDF, até 10 MB). A validação é automática e confere CPF e data de nascimento.</p>
            </div>
            {status === 'rejeitado' && <Alert tone="error" title="Documento não validado">{user.verificacao.motivoRejeicao}</Alert>}
            {busy || status === 'em_analise' ? (
              <div className="flex items-center gap-3 rounded-xl bg-zinc-50 p-5 text-sm text-zinc-700">
                <Spinner /> Validando documento automaticamente…
              </div>
            ) : (
              <>
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-zinc-300 p-8 text-center hover:border-zinc-500">
                  <Icon name="upload" className="size-7 text-zinc-400" />
                  <span className="text-sm font-semibold">{file ? file.name : 'Clique para selecionar o arquivo'}</span>
                  <span className="text-xs text-zinc-500">{file ? formatBytes(file.size) : 'JPEG, PNG, WebP ou PDF'}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                </label>
                <p className="text-xs text-zinc-500">Demonstração: arquivos com “invalido” no nome são recusados.</p>
                <Button type="submit" disabled={!file}>
                  Enviar para validação
                </Button>
              </>
            )}
          </form>
        )}

        {status === 'verificado' && (
          <div className="flex flex-col items-center py-6 text-center">
            <div className="mb-4 rounded-full bg-emerald-100 p-4 text-emerald-700">
              <Icon name="shield" className="size-8" />
            </div>
            <h2 className="text-xl font-bold">Identidade verificada</h2>
            <p className="mt-1 text-sm text-zinc-600">Tudo pronto para comprar com segurança.</p>
            <div className="mt-6 flex gap-2">
              <Button
                onClick={() => {
                  const to = intent.takeReturnTo();
                  nav(to && to !== '/verificacao' ? to : '/carrinho');
                }}
              >
                Continuar
              </Button>
              <ButtonLink to="/" variant="secondary">
                Ver catálogo
              </ButtonLink>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
