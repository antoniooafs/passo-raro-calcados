import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Alert, Button, Checkbox, Input, cx } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks';
import { formatCpf, formatPhone, todayISO } from '../../lib/format';
import { hasErrors, passwordStrength, validateRegister, type Errors, type RegisterInput } from '../../lib/validators';
import { ApiError, errorMessage } from '../../services/api';
import { AuthShell } from './LoginPage';

const EMPTY: RegisterInput = { nome: '', cpf: '', dataNascimento: '', telefone: '', email: '', senha: '', confirmacao: '', termos: false };
const STRENGTH = ['', 'Fraca', 'Razoável', 'Boa', 'Forte'];
const STRENGTH_COLOR = ['bg-zinc-200', 'bg-rose-500', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-600'];

export function RegisterPage() {
  useDocumentTitle('Criar conta');
  const { user, register } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [v, setV] = useState(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<keyof RegisterInput, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<Errors<keyof RegisterInput>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user && !busy) return <Navigate to="/" replace />;

  const errors = { ...validateRegister(v), ...serverErrors };
  const show = (k: keyof RegisterInput) => (touched[k] ? errors[k] : undefined);
  const set = <K extends keyof RegisterInput>(k: K, val: RegisterInput[K]) => {
    setV((s) => ({ ...s, [k]: val }));
    setServerErrors((e) => ({ ...e, [k]: undefined }));
  };
  const blur = (k: keyof RegisterInput) => () => setTouched((t) => ({ ...t, [k]: true }));
  const strength = passwordStrength(v.senha);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, true])));
    if (hasErrors(validateRegister(v))) return;
    setBusy(true);
    setError(null);
    try {
      await register(v);
      toast.success('Agora vamos confirmar sua identidade.', 'Conta criada!');
      nav('/verificacao', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.details?.errors) setServerErrors(err.details.errors as Errors<keyof RegisterInput>);
      setError(errorMessage(err));
      setBusy(false); // no sucesso, a navegação para /verificacao prevalece
    }
  };

  return (
    <AuthShell
      title="Criar conta"
      subtitle={
        <>
          Já tem conta?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <Input label="Nome completo" required autoComplete="name" value={v.nome} onChange={(e) => set('nome', e.target.value)} onBlur={blur('nome')} error={show('nome')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="CPF" required inputMode="numeric" placeholder="000.000.000-00" value={v.cpf} onChange={(e) => set('cpf', formatCpf(e.target.value))} onBlur={blur('cpf')} error={show('cpf')} />
          <Input label="Data de nascimento" required type="date" max={todayISO()} value={v.dataNascimento} onChange={(e) => set('dataNascimento', e.target.value)} onBlur={blur('dataNascimento')} error={show('dataNascimento')} hint="Somente maiores de 18 anos." />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Celular" required inputMode="tel" autoComplete="tel" placeholder="(35) 99999-9999" value={v.telefone} onChange={(e) => set('telefone', formatPhone(e.target.value))} onBlur={blur('telefone')} error={show('telefone')} hint="Enviaremos um código por SMS." />
          <Input label="E-mail" required type="email" autoComplete="email" value={v.email} onChange={(e) => set('email', e.target.value)} onBlur={blur('email')} error={show('email')} />
        </div>
        <div>
          <Input label="Senha" required type="password" autoComplete="new-password" value={v.senha} onChange={(e) => set('senha', e.target.value)} onBlur={blur('senha')} error={show('senha')} />
          {v.senha && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className={cx('h-1.5 flex-1 rounded-full', i <= strength ? STRENGTH_COLOR[strength] : 'bg-zinc-200')} />
                ))}
              </div>
              <span className="w-16 text-right text-xs font-medium text-zinc-600">{STRENGTH[strength]}</span>
            </div>
          )}
        </div>
        <Input label="Confirmar senha" required type="password" autoComplete="new-password" value={v.confirmacao} onChange={(e) => set('confirmacao', e.target.value)} onBlur={blur('confirmacao')} error={show('confirmacao')} />
        <Checkbox checked={v.termos} onChange={(c) => { set('termos', c); setTouched((t) => ({ ...t, termos: true })); }} error={show('termos')}>
          Li e aceito os termos de uso e a política de privacidade. Autorizo a validação do meu CPF, celular e documento oficial.
        </Checkbox>
        <Button type="submit" size="lg" block loading={busy}>
          Criar conta
        </Button>
        <p className="text-center text-xs text-zinc-500">Sua senha é armazenada de forma criptografada (hash com salt).</p>
      </form>
    </AuthShell>
  );
}
