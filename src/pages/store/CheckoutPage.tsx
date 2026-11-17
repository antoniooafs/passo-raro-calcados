import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ConditionPanel, ProductImage, ReservationTimer, WearBadge } from '../../components/product';
import { Alert, Button, ButtonLink, Checkbox, Icon, Input, PageLoader, Select, cx } from '../../components/ui';
import { MSG, UFS } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useCountdown, useDocumentTitle } from '../../hooks';
import { formatCep, money } from '../../lib/format';
import { ApiError, errorMessage } from '../../services/api';
import type { CartView } from '../../services/cartService';
import { orderService, validateAddress } from '../../services/orderService';
import type { Address } from '../../types/domain';
import { OrderSummary } from './CartPage';

type Step = 'revisao' | 'conservacao' | 'endereco' | 'resumo';

const ADDRESS_KEY = 'passoraro:lastAddress';

function loadAddress(nome: string): Address {
  try {
    const raw = localStorage.getItem(ADDRESS_KEY);
    if (raw) return JSON.parse(raw) as Address;
  } catch {
    /* sem armazenamento */
  }
  return { destinatario: nome, cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' };
}

/** RF07 / UC06 — Finalizar compra. */
export function CheckoutPage() {
  useDocumentTitle('Finalizar pedido');
  const { user } = useAuth();
  const { refresh } = useCart();
  const nav = useNavigate();
  const [view, setView] = useState<CartView | null>(null);
  const [fatal, setFatal] = useState<{ code?: string; message: string } | null>(null);
  const [step, setStep] = useState<Step>('revisao');
  const [consents, setConsents] = useState<Record<string, boolean>>({});
  const [consentError, setConsentError] = useState<string | null>(null);
  const [addr, setAddr] = useState<Address>(() => loadAddress(user?.nome ?? ''));
  const [addrTouched, setAddrTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const expiresMs = useCountdown(view?.earliestExpiry);
  const expired = !!view?.earliestExpiry && expiresMs <= 0;

  // Passo 2 do UC06 — ao abrir o checkout, o sistema garante as reservas.
  useEffect(() => {
    orderService
      .prepareCheckout()
      .then((v) => {
        setView(v);
        void refresh();
      })
      .catch((e) => setFatal({ code: e instanceof ApiError ? e.code : undefined, message: errorMessage(e) }));
  }, [refresh]);

  if (fatal?.code === 'IDENTITY_REQUIRED') return <Navigate to="/verificacao" replace />;

  if (fatal || expired)
    return (
      <div className="container-page max-w-xl py-16 text-center">
        <div className="mx-auto mb-4 w-fit rounded-2xl bg-amber-100 p-4 text-amber-700">
          <Icon name={expired ? 'clock' : 'alert'} className="size-8" />
        </div>
        <h1 className="heading text-2xl">{expired ? 'Tempo limite excedido' : 'Não foi possível iniciar o checkout'}</h1>
        <p className="mt-3 text-zinc-600">{expired ? MSG.EXPIRADO : fatal?.message}</p>
        <div className="mt-6 flex justify-center gap-2">
          <ButtonLink to="/carrinho">Voltar ao carrinho</ButtonLink>
          <ButtonLink to="/" variant="secondary">
            Ver catálogo
          </ButtonLink>
        </div>
      </div>
    );

  if (!view) return <PageLoader />;

  const uniques = view.lines.filter((l) => l.product.kind === 'colecionavel');
  const steps: { key: Step; label: string }[] = [
    { key: 'revisao', label: 'Revisão' },
    ...(uniques.length ? [{ key: 'conservacao' as Step, label: 'Estado de conservação' }] : []),
    { key: 'endereco', label: 'Endereço' },
    { key: 'resumo', label: 'Pagamento' },
  ];
  const idx = steps.findIndex((s) => s.key === step);
  const next = () => setStep(steps[idx + 1].key);
  const back = () => setStep(steps[idx - 1].key);
  const addrErrors = validateAddress(addr);

  const confirmConsents = () => {
    // Exceção "Falta de consentimento do Estado Físico".
    if (uniques.some((l) => !consents[l.product.id])) return setConsentError(MSG.CONSENTIMENTO);
    setConsentError(null);
    next();
  };

  const confirmAddress = () => {
    setAddrTouched(true);
    if (Object.keys(addrErrors).length) return;
    try {
      localStorage.setItem(ADDRESS_KEY, JSON.stringify(addr));
    } catch {
      /* opcional */
    }
    next();
  };

  const goToPayment = async () => {
    setBusy(true);
    setPayError(null);
    try {
      const s = await orderService.createCheckoutSession(addr, Object.keys(consents).filter((k) => consents[k]));
      nav(`/gateway/pagamento/${s.id}`);
    } catch (e) {
      setPayError(errorMessage(e));
      if (e instanceof ApiError && e.code === 'CONSENT_REQUIRED') setStep('conservacao');
    } finally {
      setBusy(false);
    }
  };

  const setA = (k: keyof Address, v: string) => setAddr((a) => ({ ...a, [k]: v }));
  const aErr = (k: keyof Address) => (addrTouched ? addrErrors[k] : undefined);

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="heading text-3xl">Finalizar pedido</h1>
        {view.earliestExpiry && (
          <div className="w-full sm:w-auto">
            <ReservationTimer expiraEm={view.earliestExpiry} />
          </div>
        )}
      </div>

      <ol className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {steps.map((s, i) => (
          <li key={s.key} className={cx('flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold', i === idx ? 'bg-zinc-900 text-white' : i < idx ? 'bg-emerald-100 text-emerald-800' : 'bg-zinc-100 text-zinc-500')}>
            <span className="flex size-5 items-center justify-center rounded-full bg-white/20 text-xs">{i < idx ? <Icon name="check" className="size-3.5" /> : i + 1}</span>
            {s.label}
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {step === 'revisao' && (
            <section className="card divide-y divide-zinc-100">
              <h2 className="p-5 font-bold">Itens do pedido</h2>
              {view.lines.map((l) => (
                <div key={`${l.product.id}-${l.item.tamanho}`} className="flex items-center gap-4 p-5">
                  <ProductImage src={l.product.fotos[0]?.src} alt={l.product.nome} className="size-16 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{l.product.nome}</p>
                    <p className="text-sm text-zinc-500">
                      Tam. {l.item.tamanho} · {l.item.quantidade} un.
                    </p>
                    {l.product.kind === 'colecionavel' && (
                      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-brand-700">
                        <Icon name="lock" className="size-3.5" /> Reservado exclusivamente para você
                      </p>
                    )}
                  </div>
                  <p className="font-semibold">{money(l.total)}</p>
                </div>
              ))}
              <div className="flex justify-end p-5">
                <Button onClick={next}>
                  Continuar <Icon name="chevronRight" className="size-4" />
                </Button>
              </div>
            </section>
          )}

          {step === 'conservacao' && (
            <section className="space-y-4">
              <Alert tone="warning" title="Confira o estado de conservação">
                Itens usados/colecionáveis são vendidos no estado apresentado. Analise as fotos e o grau de desgaste e confirme a ciência para prosseguir.
              </Alert>
              {uniques.map((l) => (
                <div key={l.product.id} className="card space-y-4 p-5">
                  <div className="flex items-center gap-3">
                    <ProductImage src={l.product.fotos[0]?.src} alt={l.product.nome} className="size-14 rounded-xl" />
                    <div>
                      <p className="font-semibold">{l.product.nome}</p>
                      <p className="text-sm text-zinc-500">Tam. {l.item.tamanho}</p>
                    </div>
                  </div>
                  <ConditionPanel product={l.product} showPhotos />
                  <div className={cx('rounded-xl border-2 p-4', consents[l.product.id] ? 'border-emerald-300 bg-emerald-50' : consentError ? 'border-rose-300 bg-rose-50' : 'border-zinc-200')}>
                    <Checkbox
                      checked={!!consents[l.product.id]}
                      onChange={(v) => {
                        setConsents((c) => ({ ...c, [l.product.id]: v }));
                        setConsentError(null);
                      }}
                    >
                      <strong>Declaro estar ciente do estado de conservação</strong> deste par ({l.product.grauDesgaste}), conforme as fotos, a descrição e a classificação apresentadas, e concordo em adquiri-lo nessas condições.
                    </Checkbox>
                  </div>
                </div>
              ))}
              {consentError && <Alert tone="error">{consentError}</Alert>}
              <div className="flex justify-between">
                <Button variant="ghost" onClick={back}>
                  <Icon name="chevronLeft" className="size-4" /> Voltar
                </Button>
                <Button onClick={confirmConsents}>
                  Confirmar e continuar <Icon name="chevronRight" className="size-4" />
                </Button>
              </div>
            </section>
          )}

          {step === 'endereco' && (
            <section className="card space-y-4 p-5">
              <h2 className="flex items-center gap-2 font-bold">
                <Icon name="map" className="size-5" /> Endereço de entrega
              </h2>
              <Input label="Destinatário" required value={addr.destinatario} onChange={(e) => setA('destinatario', e.target.value)} error={aErr('destinatario')} />
              <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
                <Input label="CEP" required inputMode="numeric" value={formatCep(addr.cep)} onChange={(e) => setA('cep', e.target.value)} error={aErr('cep')} />
                <Input label="Logradouro" required value={addr.logradouro} onChange={(e) => setA('logradouro', e.target.value)} error={aErr('logradouro')} />
              </div>
              <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
                <Input label="Número" required value={addr.numero} onChange={(e) => setA('numero', e.target.value)} error={aErr('numero')} />
                <Input label="Complemento" value={addr.complemento ?? ''} onChange={(e) => setA('complemento', e.target.value)} />
              </div>
              <div className="grid gap-4 sm:grid-cols-[1fr_1fr_120px]">
                <Input label="Bairro" required value={addr.bairro} onChange={(e) => setA('bairro', e.target.value)} error={aErr('bairro')} />
                <Input label="Cidade" required value={addr.cidade} onChange={(e) => setA('cidade', e.target.value)} error={aErr('cidade')} />
                <Select label="UF" required value={addr.uf} onChange={(e) => setA('uf', e.target.value)} error={aErr('uf')}>
                  <option value="">—</option>
                  {UFS.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </Select>
              </div>
              <div className="flex justify-between pt-2">
                <Button variant="ghost" onClick={back}>
                  <Icon name="chevronLeft" className="size-4" /> Voltar
                </Button>
                <Button onClick={confirmAddress}>
                  Continuar <Icon name="chevronRight" className="size-4" />
                </Button>
              </div>
            </section>
          )}

          {step === 'resumo' && (
            <section className="space-y-4">
              <div className="card divide-y divide-zinc-100">
                <h2 className="p-5 font-bold">Confira seu pedido</h2>
                {view.lines.map((l) => (
                  <div key={`${l.product.id}-${l.item.tamanho}`} className="flex items-center gap-3 p-4">
                    <ProductImage src={l.product.fotos[0]?.src} alt={l.product.nome} className="size-12 rounded-lg" />
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="truncate font-semibold">{l.product.nome}</p>
                      <p className="text-zinc-500">
                        Tam. {l.item.tamanho} · {l.item.quantidade} un.
                      </p>
                    </div>
                    {l.product.grauDesgaste && (
                      <span className="flex items-center gap-1.5">
                        <WearBadge grade={l.product.grauDesgaste} />
                        <Icon name="check" className="size-4 text-emerald-600" />
                      </span>
                    )}
                    <p className="text-sm font-semibold">{money(l.total)}</p>
                  </div>
                ))}
                <div className="p-5 text-sm">
                  <p className="font-semibold">Entrega</p>
                  <p className="text-zinc-600">
                    {addr.destinatario} — {addr.logradouro}, {addr.numero}
                    {addr.complemento ? ` (${addr.complemento})` : ''} · {addr.bairro} · {addr.cidade}/{addr.uf} · CEP {formatCep(addr.cep)}
                  </p>
                  <button className="mt-1 text-xs font-semibold text-brand-600 hover:underline" onClick={() => setStep('endereco')}>
                    Alterar endereço
                  </button>
                </div>
              </div>
              {payError && <Alert tone="error">{payError}</Alert>}
              <Alert tone="info">
                Você será redirecionado para o ambiente seguro do nosso parceiro de pagamentos. Ao aprovar, o pedido é confirmado e as peças únicas saem do catálogo imediatamente.
              </Alert>
              <div className="flex justify-between">
                <Button variant="ghost" onClick={back}>
                  <Icon name="chevronLeft" className="size-4" /> Voltar
                </Button>
                <Button size="lg" variant="brand" loading={busy} onClick={goToPayment}>
                  <Icon name="lock" className="size-4" /> Ir para pagamento
                </Button>
              </div>
            </section>
          )}
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <OrderSummary subtotal={view.subtotal} frete={view.frete} total={view.total} />
        </div>
      </div>
    </div>
  );
}
