import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useApp } from '../lib/store';
import { Spinner } from './ui';

/* ------------------------------------------------------------------ Logo -- */
export function Crest({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="crestGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5e3b3" />
          <stop offset="50%" stopColor="#d4af5f" />
          <stop offset="100%" stopColor="#a67d32" />
        </linearGradient>
      </defs>
      <path d="M32 3 57 12v22c0 13-10 23-25 27C17 57 7 47 7 34V12z" fill="#0a1f44" />
      <path d="M32 7 53 14.5v19.4C53 45 44.6 53.6 32 57.2 19.4 53.6 11 45 11 33.9V14.5z" fill="none" stroke="url(#crestGold)" strokeWidth="2" />
      <text x="32" y="42" textAnchor="middle" fontFamily="Cormorant Garamond, Georgia, serif" fontSize="25" fontWeight="700" fill="url(#crestGold)">
        SC
      </text>
    </svg>
  );
}

export function Logo({ tone = 'light', compact = false }: { tone?: 'light' | 'dark'; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <Crest className="h-10 w-10 shrink-0" />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className={`font-display text-[1.32rem] font-semibold tracking-[0.14em] ${tone === 'light' ? 'text-white' : 'text-navy-900'}`}>
            STERLING CREST
          </span>
          <span className={`mt-1 text-[0.6rem] font-medium tracking-[0.52em] ${tone === 'light' ? 'text-gold-300' : 'text-gold-600'}`}>
            CAPITAL
          </span>
        </span>
      )}
    </span>
  );
}

/* --------------------------------------------------------------- Buttons -- */
type Variant = 'gold' | 'navy' | 'outline' | 'outlineLight' | 'ghost' | 'danger' | 'soft';
const VARIANTS: Record<Variant, string> = {
  gold:
    'bg-gradient-to-r from-gold-500 via-gold-400 to-gold-500 text-navy-900 font-semibold shadow-[0_12px_30px_-14px_rgba(197,155,67,0.9)] hover:brightness-110',
  navy: 'bg-navy-800 text-white font-semibold hover:bg-navy-700',
  outline: 'border border-navy-800/20 bg-white/70 text-navy-800 font-medium hover:border-gold-400 hover:text-navy-900',
  outlineLight: 'border border-white/25 bg-white/5 text-white font-medium hover:border-gold-300 hover:text-gold-200',
  ghost: 'text-navy-700 font-medium hover:text-gold-600 hover:bg-navy-50',
  danger: 'bg-rose-600 text-white font-semibold hover:bg-rose-500',
  soft: 'bg-navy-50 text-navy-800 font-medium hover:bg-navy-100',
};
const SIZES = {
  sm: 'px-3.5 py-2 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-6 py-3.5 text-sm',
};
export function btn(variant: Variant = 'gold', size: keyof typeof SIZES = 'md', extra = '') {
  return `inline-flex items-center justify-center gap-2 rounded-full transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

export function Button({
  variant = 'gold',
  size = 'md',
  loading,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZES; loading?: boolean }) {
  return (
    <button className={btn(variant, size, className)} disabled={rest.disabled || loading} {...rest}>
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

/* ----------------------------------------------------------------- Forms -- */
const INPUT_CLS =
  'w-full rounded-xl border border-mist-300 bg-white px-4 py-2.5 text-sm text-navy-800 placeholder:text-slate-400 outline-none transition focus:border-gold-400 focus:ring-4 focus:ring-gold-400/15 disabled:bg-mist-100';

export function Field({
  label,
  hint,
  error,
  children,
  className = '',
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-navy-600">{label}</span>
      {children}
      {hint && !error && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}
      {error && <span className="mt-1.5 block text-xs font-medium text-rose-600">{error}</span>}
    </label>
  );
}

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${INPUT_CLS} ${className}`} {...rest} />;
}
export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${INPUT_CLS} ${className}`} {...rest}>
      {children}
    </select>
  );
}
export function Textarea({ className = '', rows = 4, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={rows} className={`${INPUT_CLS} resize-y ${className}`} {...rest} />;
}

/* ---------------------------------------------------------------- Badges -- */
const TONES: Record<string, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  navy: 'bg-navy-50 text-navy-700 ring-navy-600/20',
  gold: 'bg-gold-50 text-gold-700 ring-gold-500/30',
};
export function Badge({ tone = 'slate', children, className = '' }: { tone?: keyof typeof TONES; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ring-1 ring-inset ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}
export function statusTone(status: string): keyof typeof TONES {
  switch (status) {
    case 'active':
    case 'approved':
    case 'completed':
    case 'answered':
      return 'emerald';
    case 'pending':
    case 'pending_verification':
    case 'open':
      return 'amber';
    case 'rejected':
    case 'suspended':
      return 'rose';
    default:
      return 'slate';
  }
}
export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone(status)}>{status.replace(/_/g, ' ')}</Badge>;
}

export function DemoBadge({ label = 'Demonstration data' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-300/60 bg-gold-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-gold-700">
      <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
      {label}
    </span>
  );
}

/* ---------------------------------------------------------------- Layout -- */
export function Panel({ title, subtitle, action, children, className = '' }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card-luxe rounded-2xl ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-mist-200 px-5 py-4 sm:px-6">
          <div>
            {title && <h3 className="font-display text-xl font-semibold text-navy-900">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

export function Alert({ kind = 'info', children }: { kind?: 'info' | 'success' | 'error' | 'warning'; children: ReactNode }) {
  const map = {
    info: 'border-navy-200 bg-navy-50 text-navy-700',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    error: 'border-rose-200 bg-rose-50 text-rose-700',
    warning: 'border-gold-300 bg-gold-50 text-gold-700',
  };
  return <div className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${map[kind]}`}>{children}</div>;
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; maxWidth?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-navy-950/60 p-4 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div className={`animate-rise w-full ${maxWidth} max-h-[88vh] overflow-y-auto rounded-2xl bg-white shadow-luxe thin-scroll`} onClick={(e) => e.stopPropagation()}>
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-mist-200 bg-white px-5 py-4">
          <h3 className="font-display text-xl font-semibold text-navy-900">{title}</h3>
          <button onClick={onClose} className="rounded-full p-1.5 text-slate-500 transition hover:bg-mist-100 hover:text-navy-900" aria-label="Close">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div className="px-5 py-5">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-mist-300 px-6 py-10 text-center">
      <div className="mb-3 h-10 w-10 rounded-full border border-gold-300/60 bg-gold-50" />
      <p className="text-sm font-semibold text-navy-800">{title}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Tabs({ items, active, onChange }: { items: { id: string; label: string; count?: number }[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="thin-scroll -mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {items.map((it) => (
        <button
          key={it.id}
          onClick={() => onChange(it.id)}
          className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
            active === it.id ? 'bg-navy-800 text-white shadow-sm' : 'text-navy-600 hover:bg-navy-50 hover:text-navy-900'
          }`}
        >
          {it.label}
          {typeof it.count === 'number' && it.count > 0 && (
            <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${active === it.id ? 'bg-gold-400/25 text-gold-200' : 'bg-gold-100 text-gold-700'}`}>{it.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------- Utilities -- */
export function Money({ usdMinor, className = '', currency }: { usdMinor: number; className?: string; currency?: string }) {
  const { formatMoney } = useApp();
  return <span className={`tabular-nums ${className}`}>{formatMoney(usdMinor, currency)}</span>;
}

export function fmtDate(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function fmtDay(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function CurrencySelect({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { currency, setCurrency, currencies, rates } = useApp();
  return (
    <label className="inline-flex items-center gap-1.5" title={rates?.mode === 'live' ? `Live rates · ${rates.source}` : 'Indicative rates'}>
      <span className="sr-only">Display currency</span>
      <select
        value={currency}
        onChange={(e) => setCurrency(e.target.value)}
        className={
          tone === 'dark'
            ? 'rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white outline-none transition hover:border-gold-300/60 [&>option]:text-navy-900'
            : 'rounded-full border border-mist-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 outline-none transition focus:border-gold-400'
        }
      >
        {currencies.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code}
          </option>
        ))}
      </select>
    </label>
  );
}

export function RateNote({ className = '' }: { className?: string }) {
  const { rates } = useApp();
  if (!rates) return null;
  return (
    <p className={`text-[11px] leading-relaxed ${className || 'text-slate-500'}`}>
      {rates.mode === 'live' ? 'Live' : 'Indicative'} exchange rates · {rates.source}
      {rates.mode !== 'live' && ' (live feed unavailable, figures shown are indicative)'}
    </p>
  );
}
