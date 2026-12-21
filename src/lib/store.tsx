import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import type { AuthUser, CurrencyMeta, RatesPayload } from './types';

interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  message: string;
}

interface AppState {
  ready: boolean;
  user: AuthUser | null;
  demoMode: boolean;
  rates: RatesPayload | null;
  currencies: CurrencyMeta[];
  currency: string;
  setCurrency: (code: string) => void;
  refreshUser: () => Promise<void>;
  setUser: (u: AuthUser | null) => void;
  refreshRates: (force?: boolean) => Promise<void>;
  formatMoney: (usdMinor: number, currencyOverride?: string) => string;
  formatDisplay: (displayMinor: number, currencyCode: string) => string;
  toDisplayAmount: (usdMinor: number) => number;
  toUsdMinor: (displayAmount: number, currencyCode: string) => number;
  toasts: Toast[];
  toast: (message: string, kind?: Toast['kind']) => void;
  dismissToast: (id: number) => void;
}

const Ctx = createContext<AppState | null>(null);

const STORAGE_KEY = 'scc_display_currency';
const FALLBACK_RATES: Record<string, number> = { USD: 1, GBP: 0.79, EUR: 0.92, NGN: 1540, CAD: 1.37, AUD: 1.52, TRY: 34.5 };

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [demoMode, setDemoMode] = useState(true);
  const [rates, setRates] = useState<RatesPayload | null>(null);
  const [currency, setCurrencyState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || 'USD';
    } catch {
      return 'USD';
    }
  });
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: string, kind: Toast['kind'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5200);
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const refreshRates = useCallback(async (force = false) => {
    try {
      const data = await api.get<RatesPayload>(`/rates${force ? '?refresh=1' : ''}`);
      setRates(data);
    } catch {
      setRates({
        base: 'USD',
        rates: FALLBACK_RATES,
        source: 'Sterling Crest indicative baseline',
        sourceUrl: null,
        fetchedAt: new Date().toISOString(),
        mode: 'fallback',
        note: 'Exchange-rate feed unavailable.',
        currencies: [],
      });
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.get<{ user: AuthUser; demoMode: boolean }>('/auth/me');
      setUser(data.user);
      setDemoMode(data.demoMode);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.all([refreshUser(), refreshRates()]);
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshUser, refreshRates]);

  // Follow the customer's saved preference once we know who is signed in.
  useEffect(() => {
    if (user && user.role === 'customer' && user.displayCurrency) {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(STORAGE_KEY);
      } catch {
        stored = null;
      }
      if (!stored) setCurrencyState(user.displayCurrency);
    }
  }, [user]);

  const setCurrency = useCallback((code: string) => {
    setCurrencyState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const rateMap = rates?.rates || FALLBACK_RATES;
  const currencies = useMemo<CurrencyMeta[]>(() => {
    if (rates?.currencies && rates.currencies.length) return rates.currencies;
    return [
      { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
      { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB' },
      { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE' },
      { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', locale: 'en-NG' },
      { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', locale: 'en-CA' },
      { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU' },
      { code: 'TRY', symbol: '₺', name: 'Turkish Lira', locale: 'tr-TR' },
    ];
  }, [rates]);

  const formatDisplay = useCallback(
    (displayMinor: number, currencyCode: string) => {
      const meta = currencies.find((c) => c.code === currencyCode);
      try {
        return new Intl.NumberFormat(meta?.locale || 'en-US', {
          style: 'currency',
          currency: currencyCode,
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(displayMinor / 100);
      } catch {
        return `${currencyCode} ${(displayMinor / 100).toFixed(2)}`;
      }
    },
    [currencies],
  );

  const formatMoney = useCallback(
    (usdMinor: number, currencyOverride?: string) => {
      const code = currencyOverride || currency;
      const rate = rateMap[code] ?? 1;
      const value = (usdMinor / 100) * rate;
      const meta = currencies.find((c) => c.code === code);
      try {
        return new Intl.NumberFormat(meta?.locale || 'en-US', {
          style: 'currency',
          currency: code,
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(value);
      } catch {
        return `${code} ${value.toFixed(2)}`;
      }
    },
    [currency, rateMap, currencies],
  );

  const toDisplayAmount = useCallback((usdMinor: number) => (usdMinor / 100) * (rateMap[currency] ?? 1), [rateMap, currency]);
  const toUsdMinor = useCallback(
    (displayAmount: number, currencyCode: string) => Math.round((displayAmount / (rateMap[currencyCode] ?? 1)) * 100),
    [rateMap],
  );

  const value: AppState = {
    ready,
    user,
    demoMode,
    rates,
    currencies,
    currency,
    setCurrency,
    refreshUser,
    setUser,
    refreshRates,
    formatMoney,
    formatDisplay,
    toDisplayAmount,
    toUsdMinor,
    toasts,
    toast,
    dismissToast,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
