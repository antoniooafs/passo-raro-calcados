import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Spinner, cx, Icon } from '../../components/ui';
import { MSG } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useAsync, useCountdown, useDocumentTitle } from '../../hooks';
import { formatCountdown, money } from '../../lib/format';
import { ApiError, errorMessage } from '../../services/api';
import { orderService } from '../../services/orderService';
import { paymentGateway, TEST_CARDS, type CardData } from '../../services/paymentGateway';

/**
 * Ambiente de pagamento terceirizado (UC06 passos 7–8). Visual propositalmente
 * diferente da loja para representar o "outro site" do provedor.
 */
export function PaymentGatewayPage() {
  useDocumentTitle('PayFlux — Pagamento seguro');
  const { sessionId = '' } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { refresh } = useCart();
  const { data: session, error: loadError } = useAsync(() => orderService.getCheckoutSession(sessionId), [sessionId]);
  const [tab, setTab] = useState<'cartao' | 'pix'>('cartao');
  const [card, setCard] = useState<CardData>({ numero: '', nome: '', validade: '', cvv: '' });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'error' | 'expired'; message: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const left = useCountdown(session?.expiraEm);
  const expired = (!!session?.expiraEm && left <= 0) || session?.status === 'expirada';

  const handle = async (fn: () => Promise<{ session: { status: string }; order?: { id: string } }>) => {
    setBusy(true);
    setResult(null);
    setFormError(null);
    try {
      const r = await fn();
      await refresh();
      if (r.order) nav(`/pedido/${r.order.id}`, { replace: true });
      else setResult({ tone: 'error', message: 'Pagamento recusado pelo emissor. Nenhum valor foi cobrado.' });
    } catch (e) {
      // Erros de preenchimento ficam no formulário; não encerram a tentativa.
      if (e instanceof ApiError && e.code === 'VALIDATION') return setFormError(e.message);
      setResult({ tone: e instanceof ApiError && e.code === 'RESERVATION_EXPIRED' ? 'expired' : 'error', message: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const payCard = (e: FormEvent) => {
    e.preventDefault();
    void handle(() => paymentGateway.payWithCard(sessionId, card));
  };

  const fmtCard = (v: string) =>
    v
      .replace(/\D/g, '')
      .slice(0, 16)
      .replace(/(\d{4})(?=\d)/g, '$1 ');
  const fmtExp = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  };

  const closed = session && session.status !== 'aberta';

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-indigo-900 to-violet-900 px-4 py-8 text-zinc-900">
      <div className="mx-auto max-w-md">
        <div className="mb-6 flex items-center justify-between text-white">
          <div className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-xl bg-white/15">
              <Icon name="shield" className="size-5" />
            </div>
            <div>
              <p className="text-lg leading-none font-black tracking-tight">PayFlux</p>
              <p className="text-[11px] text-indigo-200">Ambiente de pagamento simulado</p>
            </div>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs">
            <Icon name="lock" className="size-3.5" /> Conexão segura
          </span>
        </div>

        <div className="overflow-hidden rounded-3xl bg-white shadow-2xl">
          {!session && !loadError ? (
            <div className="flex justify-center p-16 text-indigo-600">
              <Spinner className="size-8" />
            </div>
          ) : loadError ? (
            <div className="p-8 text-center">
              <p className="font-semibold">{loadError}</p>
              <Link to="/carrinho" className="mt-4 inline-block text-sm font-semibold text-indigo-600">
                Voltar à loja
              </Link>
            </div>
          ) : (
            session && (
              <>
                <div className="border-b border-zinc-100 bg-zinc-50 p-6">
                  <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Pagamento para</p>
                  <p className="font-bold">Passo Raro Comércio de Calçados</p>
                  <div className="mt-3 flex items-end justify-between">
                    <div className="text-sm text-zinc-600">
                      {session.itens.length} {session.itens.length === 1 ? 'item' : 'itens'} · {user?.nome}
                    </div>
                    <p className="text-3xl font-black text-indigo-950">{money(session.total)}</p>
                  </div>
                  {session.expiraEm && !expired && (
                    <p className={cx('mt-3 flex items-center gap-1.5 text-xs font-semibold', left < 120_000 ? 'text-rose-600' : 'text-indigo-700')}>
                      <Icon name="timer" className="size-3.5" /> Reserva dos itens únicos expira em <span className="font-mono">{formatCountdown(left)}</span>
                    </p>
                  )}
                </div>

                {expired || result?.tone === 'expired' ? (
                  <div className="space-y-4 p-6 text-center">
                    <div className="mx-auto w-fit rounded-2xl bg-amber-100 p-3 text-amber-700">
                      <Icon name="clock" className="size-7" />
                    </div>
                    <p className="font-bold">Tempo limite excedido</p>
                    <p className="text-sm text-zinc-600">{MSG.EXPIRADO}</p>
                    <Link to="/carrinho" className="inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white">
                      Voltar à loja
                    </Link>
                  </div>
                ) : closed && session.status === 'recusada' && !result ? (
                  <div className="space-y-4 p-6 text-center">
                    <p className="font-bold">Esta tentativa de pagamento foi recusada.</p>
                    <Link to="/checkout" className="inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white">
                      Tentar novamente
                    </Link>
                  </div>
                ) : result?.tone === 'error' ? (
                  <div className="space-y-4 p-6 text-center">
                    <div className="mx-auto w-fit rounded-2xl bg-rose-100 p-3 text-rose-700">
                      <Icon name="alert" className="size-7" />
                    </div>
                    <p className="font-bold">Pagamento não aprovado</p>
                    <p className="text-sm text-zinc-600">{result.message}</p>
                    <p className="text-xs text-zinc-500">Sua reserva continua válida até o fim do prazo.</p>
                    <Link to="/checkout" className="inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white">
                      Voltar e tentar novamente
                    </Link>
                  </div>
                ) : (
                  <div className="p-6">
                    <div className="mb-5 grid grid-cols-2 rounded-xl bg-zinc-100 p-1 text-sm font-semibold">
                      {(['cartao', 'pix'] as const).map((t) => (
                        <button key={t} onClick={() => setTab(t)} className={cx('flex items-center justify-center gap-2 rounded-lg py-2', tab === t ? 'bg-white shadow' : 'text-zinc-500')}>
                          <Icon name={t === 'cartao' ? 'card' : 'pix'} className="size-4" /> {t === 'cartao' ? 'Cartão' : 'PIX'}
                        </button>
                      ))}
                    </div>

                    {busy ? (
                      <div className="flex flex-col items-center gap-3 py-10 text-indigo-700">
                        <Spinner className="size-8" />
                        <p className="text-sm font-semibold">Processando pagamento…</p>
                      </div>
                    ) : tab === 'cartao' ? (
                      <form onSubmit={payCard} className="space-y-3">
                        {formError && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700" role="alert">{formError}</p>}
                        <input className="input" placeholder="Número do cartão" inputMode="numeric" value={card.numero} onChange={(e) => setCard({ ...card, numero: fmtCard(e.target.value) })} aria-label="Número do cartão" />
                        <input className="input" placeholder="Nome impresso no cartão" value={card.nome} onChange={(e) => setCard({ ...card, nome: e.target.value.toUpperCase() })} aria-label="Nome no cartão" />
                        <div className="grid grid-cols-2 gap-3">
                          <input className="input" placeholder="MM/AA" inputMode="numeric" value={card.validade} onChange={(e) => setCard({ ...card, validade: fmtExp(e.target.value) })} aria-label="Validade" />
                          <input className="input" placeholder="CVV" inputMode="numeric" maxLength={4} value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '') })} aria-label="CVV" />
                        </div>
                        <button type="submit" className="w-full rounded-xl bg-indigo-600 py-3 font-bold text-white hover:bg-indigo-700">
                          Pagar {money(session.total)}
                        </button>
                        <div className="rounded-xl bg-indigo-50 p-3 text-xs text-indigo-900">
                          <p className="mb-1 font-semibold">Cartões de teste</p>
                          <button type="button" className="block hover:underline" onClick={() => setCard({ numero: TEST_CARDS.aprovado, nome: 'CLIENTE TESTE', validade: '12/30', cvv: '123' })}>
                            ✔ Aprovado: {TEST_CARDS.aprovado}
                          </button>
                          <button type="button" className="block hover:underline" onClick={() => setCard({ numero: TEST_CARDS.recusado, nome: 'CLIENTE TESTE', validade: '12/30', cvv: '123' })}>
                            ✖ Recusado: {TEST_CARDS.recusado}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="space-y-4 text-center">
                        <div className="mx-auto grid size-44 grid-cols-8 gap-0.5 rounded-xl bg-white p-3 ring-1 ring-zinc-200" aria-label="QR Code simulado">
                          {Array.from({ length: 64 }, (_, i) => (
                            <div key={i} className={cx('rounded-[1px]', (i * 37 + sessionId.charCodeAt(i % sessionId.length)) % 3 === 0 ? 'bg-zinc-900' : 'bg-white')} />
                          ))}
                        </div>
                        <p className="text-sm text-zinc-600">Escaneie com o app do seu banco (simulado).</p>
                        <div className="grid grid-cols-2 gap-2">
                          <button onClick={() => handle(() => paymentGateway.payWithPix(sessionId, false))} className="rounded-xl border border-zinc-300 py-2.5 text-sm font-semibold">
                            Simular falha
                          </button>
                          <button onClick={() => handle(() => paymentGateway.payWithPix(sessionId, true))} className="rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white">
                            Simular pagamento
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )
          )}
        </div>
        <p className="mt-6 text-center text-xs text-indigo-200">
          <Link to="/checkout" className="underline">
            Cancelar e voltar para a loja
          </Link>
        </p>
      </div>
    </div>
  );
}
