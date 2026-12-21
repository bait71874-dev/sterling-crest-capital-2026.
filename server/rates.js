/**
 * Currency rates.
 * Primary source: open.er-api.com (European Central Bank reference rates, free, no key).
 * If the live feed cannot be reached the platform falls back to an indicative baseline
 * and reports mode: 'fallback' so the UI can label the figures honestly.
 */
export const SUPPORTED_CURRENCIES = ['USD', 'GBP', 'EUR', 'NGN', 'CAD', 'AUD', 'TRY'];

export const CURRENCY_META = {
  USD: { symbol: '$', name: 'US Dollar', locale: 'en-US' },
  GBP: { symbol: '£', name: 'British Pound', locale: 'en-GB' },
  EUR: { symbol: '€', name: 'Euro', locale: 'de-DE' },
  NGN: { symbol: '₦', name: 'Nigerian Naira', locale: 'en-NG' },
  CAD: { symbol: 'CA$', name: 'Canadian Dollar', locale: 'en-CA' },
  AUD: { symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU' },
  TRY: { symbol: '₺', name: 'Turkish Lira', locale: 'tr-TR' },
};

const BASELINE = { USD: 1, GBP: 0.79, EUR: 0.92, NGN: 1540, CAD: 1.37, AUD: 1.52, TRY: 34.5 };

let cache = null;
let cacheAt = 0;
const TTL_MS = 30 * 60 * 1000;

function fallbackRates(reason) {
  return {
    base: 'USD',
    rates: { ...BASELINE },
    source: 'Sterling Crest indicative baseline',
    sourceUrl: null,
    fetchedAt: new Date().toISOString(),
    mode: 'fallback',
    note: reason,
  };
}

export async function getRates(force = false) {
  const t = Date.now();
  if (!force && cache && t - cacheAt < TTL_MS) return cache;
  if (process.env.DISABLE_LIVE_RATES === '1') {
    cache = fallbackRates('Live exchange-rate feed disabled in this environment.');
    cacheAt = t;
    return cache;
  }
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: AbortSignal.timeout(6000),
      headers: { accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`FX feed responded ${res.status}`);
    const data = await res.json();
    if (data.result !== 'success' || !data.rates) throw new Error('Unexpected FX payload');
    const rates = {};
    for (const code of SUPPORTED_CURRENCIES) {
      const v = Number(data.rates[code]);
      rates[code] = code === 'USD' ? 1 : Number.isFinite(v) && v > 0 ? v : BASELINE[code];
    }
    cache = {
      base: 'USD',
      rates,
      source: data.provider || 'open.er-api.com',
      sourceUrl: 'https://open.er-api.com/v6/latest/USD',
      fetchedAt: data.time_last_update_utc || new Date().toISOString(),
      mode: 'live',
      note: null,
    };
    cacheAt = t;
    return cache;
  } catch (err) {
    cache = fallbackRates(`Live exchange-rate feed unavailable: ${err.message}`);
    cacheAt = t;
    return cache;
  }
}

export function toDisplayMinor(usdMinor, currency, rates) {
  const rate = rates[currency] ?? 1;
  return Math.round((usdMinor / 100) * rate * 100);
}

export function toUsdMinor(displayMinor, currency, rates) {
  const rate = rates[currency] ?? 1;
  if (!rate) return displayMinor;
  return Math.round((displayMinor / 100 / rate) * 100);
}
