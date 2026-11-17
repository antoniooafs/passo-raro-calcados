/**
 * Intenção pendente do visitante (UC02 alternativa "Redirecionamento por tentativa de compra").
 * Guardada em sessionStorage — nunca na URL (RNF05).
 */
export interface PurchaseIntent {
  productId: string;
  tamanho: number;
  quantidade: number;
  buyNow: boolean;
}

const RETURN_KEY = 'passoraro:returnTo';
const INTENT_KEY = 'passoraro:intent';

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export const intent = {
  setReturnTo(path: string) {
    safe(() => sessionStorage.setItem(RETURN_KEY, path), undefined);
  },
  takeReturnTo(): string | null {
    return safe(() => {
      const v = sessionStorage.getItem(RETURN_KEY);
      sessionStorage.removeItem(RETURN_KEY);
      return v;
    }, null);
  },
  setPurchase(p: PurchaseIntent) {
    safe(() => sessionStorage.setItem(INTENT_KEY, JSON.stringify(p)), undefined);
  },
  takePurchase(): PurchaseIntent | null {
    return safe(() => {
      const v = sessionStorage.getItem(INTENT_KEY);
      sessionStorage.removeItem(INTENT_KEY);
      return v ? (JSON.parse(v) as PurchaseIntent) : null;
    }, null);
  },
};
