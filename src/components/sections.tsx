import { useState } from 'react';
import { api } from '../lib/api';
import { Link } from '../lib/router';
import { useApp } from '../lib/store';
import type { Plan } from '../lib/types';
import { Alert, Button, DemoBadge, Field, Input, Select, Textarea, btn } from './kit';
import { Reveal } from './ui';

/* ------------------------------------------------------------------ Icons -- */
const ICONS: Record<string, React.ReactNode> = {
  shield: <><path d="M12 3l7 3v5c0 4.6-3 8.3-7 9.7C8 19.3 5 15.6 5 11V6z" /><path d="M9.2 12l2 2 3.6-3.8" /></>,
  chart: <><path d="M4 20V4" /><path d="M4 20h16" /><path d="M8 16v-4M12 16V8M16 16v-6" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.8 2.6 4.2 5.6 4.2 9s-1.4 6.4-4.2 9c-2.8-2.6-4.2-5.6-4.2-9S9.2 5.6 12 3z" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /><circle cx="12" cy="15.5" r="1.2" /></>,
  layers: <><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /><path d="M3 17.5l9 5 9-5" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>,
  users: <><circle cx="9" cy="8" r="3.4" /><path d="M2.5 20c.6-3.4 3.2-5.3 6.5-5.3s5.9 1.9 6.5 5.3" /><path d="M16 5.2a3.2 3.2 0 0 1 0 6" /><path d="M18.5 14.8c1.6.8 2.6 2.4 3 4.7" /></>,
  wallet: <><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18" /><circle cx="16.5" cy="14.5" r="1.2" /></>,
  doc: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /><path d="M10 12h6M10 16h6" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M4 7l8 6 8-6" /></>,
  pin: <><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></>,
  bell: <><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2.5h-15z" /><path d="M10 21h4" /></>,
};

export function Icon({ name, className = 'h-5 w-5' }: { name: keyof typeof ICONS | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name] || ICONS.layers}
    </svg>
  );
}

/* ------------------------------------------------------------- Page chrome -- */
export function PageHero({ eyebrow, title, subtitle, children }: { eyebrow: string; title: React.ReactNode; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="page-backdrop relative overflow-hidden pb-16 pt-36 text-white sm:pb-20 sm:pt-44">
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
        <p className="animate-rise text-[11px] font-semibold uppercase tracking-[0.28em] text-gold-300">{eyebrow}</p>
        <h1 className="animate-rise mt-4 max-w-4xl font-display text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-[3.8rem]">{title}</h1>
        {subtitle && <p className="animate-rise mt-5 max-w-2xl text-base leading-relaxed text-navy-100 sm:text-lg">{subtitle}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  tone = 'dark',
}: {
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: string;
  align?: 'left' | 'center';
  tone?: 'dark' | 'light';
}) {
  return (
    <div className={`${align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-2xl'}`}>
      <p className={`text-[11px] font-semibold uppercase tracking-[0.26em] ${tone === 'light' ? 'text-gold-300' : 'text-gold-600'}`}>{eyebrow}</p>
      <h2 className={`mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl lg:text-[2.7rem] ${tone === 'light' ? 'text-white' : 'text-navy-900'}`}>{title}</h2>
      {subtitle && <p className={`mt-4 text-[15px] leading-relaxed ${tone === 'light' ? 'text-navy-100' : 'text-slate-600'}`}>{subtitle}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ Plans -- */
const TIER_LABEL: Record<string, string> = { minimum: 'Minimum Plan', maximum: 'Maximum Plan', premium: 'Premium Plan' };

export function PlanCard({ plan, index = 0, compactAction = false }: { plan: Plan; index?: number; compactAction?: boolean }) {
  const { user, formatMoney } = useApp();
  const featured = plan.tier === 'premium';
  const label = TIER_LABEL[plan.tier] || plan.name;
  const href = user?.role === 'customer' ? `/portal?tab=invest&plan=${plan.id}` : user?.role === 'admin' ? '/admin?tab=plans' : `/register?plan=${plan.id}`;
  return (
    <Reveal delay={index * 90} className="h-full">
      <article
        className={`relative flex h-full flex-col overflow-hidden rounded-3xl transition-transform duration-300 hover:-translate-y-1 ${
          featured
            ? 'bg-gradient-to-b from-navy-800 to-navy-950 text-white shadow-[0_30px_70px_-35px_rgba(7,23,51,0.85)] ring-1 ring-gold-400/45'
            : 'card-luxe text-navy-900'
        }`}
      >
        <div className={`h-1 w-full ${featured ? 'bg-gradient-to-r from-gold-300 via-gold-500 to-gold-300' : 'bg-gradient-to-r from-transparent via-gold-400 to-transparent'}`} />
        <div className="flex flex-1 flex-col px-6 pb-6 pt-7 sm:px-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className={`inline-flex items-center rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${featured ? 'bg-gold-400/15 text-gold-200 ring-1 ring-gold-300/30' : 'bg-navy-50 text-navy-700 ring-1 ring-navy-100'}`}>
                {label}
              </span>
              <h3 className={`mt-3 font-display text-[1.7rem] font-semibold leading-tight ${featured ? 'text-white' : 'text-navy-900'}`}>{plan.name}</h3>
            </div>
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${featured ? 'bg-gold-400/15 text-gold-200' : 'bg-gold-50 text-gold-600'}`}>
              <Icon name={plan.tier === 'minimum' ? 'compass' : plan.tier === 'maximum' ? 'chart' : 'layers'} />
            </span>
          </div>

          <div className="mt-5">
            <p className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${featured ? 'text-navy-200' : 'text-slate-500'}`}>Indicative range</p>
            <p className={`mt-1 font-display text-[1.45rem] font-semibold tabular-nums ${featured ? 'text-gold-200' : 'text-navy-900'}`}>
              {formatMoney(plan.minAmountUsdMinor)} <span className={featured ? 'text-navy-300' : 'text-slate-400'}>–</span> {formatMoney(plan.maxAmountUsdMinor)}
            </p>
            <p className={`mt-1 text-xs ${featured ? 'text-navy-200' : 'text-slate-500'}`}>Conversion shown at indicative rates · USD base amounts ${(plan.minAmountUsdMinor / 100).toLocaleString('en-US')} – ${(plan.maxAmountUsdMinor / 100).toLocaleString('en-US')}</p>
          </div>

          <div className={`mt-5 inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${featured ? 'bg-white/8 text-navy-100' : 'bg-mist-100 text-navy-700'}`}>
            <Icon name="clock" className="h-4 w-4 text-gold-500" />
            Proposed duration · {plan.durationDays} days
          </div>

          <p className={`mt-4 text-sm leading-relaxed ${featured ? 'text-navy-100' : 'text-slate-600'}`}>{plan.description}</p>

          <ul className="mt-5 space-y-2.5">
            {plan.benefits.map((b, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm">
                <span className={`mt-0.5 grid h-4.5 w-4.5 shrink-0 place-items-center rounded-full ${featured ? 'bg-gold-400/20 text-gold-200' : 'bg-gold-50 text-gold-600'}`}>
                  <Icon name="check" className="h-3 w-3" />
                </span>
                <span className={featured ? 'text-navy-100' : 'text-navy-800'}>{b}</span>
              </li>
            ))}
          </ul>

          <div className={`mt-6 rounded-xl border p-3.5 text-xs leading-relaxed ${featured ? 'border-white/10 bg-white/[0.04] text-navy-200' : 'border-mist-200 bg-mist-50 text-slate-600'}`}>
            <p className={`mb-1 font-semibold uppercase tracking-wider ${featured ? 'text-gold-300' : 'text-gold-700'}`}>Risk information</p>
            {plan.riskInfo}
          </div>

          <div className="mt-6 flex-1" />
          <Link to={href} className={btn(featured ? 'gold' : 'navy', 'md', 'w-full')}>
            {user?.role === 'customer' ? 'Start an application' : user?.role === 'admin' ? 'Manage plans' : 'Apply for this plan'}
          </Link>
          {!compactAction && (
            <p className={`mt-2.5 text-center text-[11px] ${featured ? 'text-navy-300' : 'text-slate-500'}`}>
              Demonstration plan · no real funds are accepted
            </p>
          )}
        </div>
      </article>
    </Reveal>
  );
}

export function PlanGrid({ plans, loading }: { plans: Plan[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card-luxe h-[30rem] animate-pulse rounded-3xl" />
        ))}
      </div>
    );
  }
  if (!plans.length) {
    return <p className="text-sm text-slate-500">No active plans are published at present. Please check back shortly.</p>;
  }
  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-3">
      {plans.map((p, i) => (
        <PlanCard key={p.id} plan={p} index={i} />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------- FAQ -- */
export const FAQS: { category: string; q: string; a: string }[] = [
  {
    category: 'Getting started',
    q: 'What is Sterling Crest Capital?',
    a: 'Sterling Crest Capital is a proposed international investment and financial services platform headquartered in London, United Kingdom. This environment is a fully functional demonstration of the client portal, administrator console and reporting experience.',
  },
  {
    category: 'Getting started',
    q: 'How do I open an account?',
    a: 'Select “Open Account”, complete the registration form with your full name, email address, phone number, country and a secure password, then verify your email address using the link provided. You will then be able to sign in to your personal dashboard.',
  },
  {
    category: 'Getting started',
    q: 'What happens after I submit an application?',
    a: 'Every investment application, deposit request and withdrawal request is recorded with a unique reference and reviewed by an administrator. Decision notes and status updates appear automatically in your dashboard and notifications.',
  },
  {
    category: 'Plans & investments',
    q: 'What plans are shown?',
    a: 'Three proposed demonstration tiers are displayed: Minimum ($200–$2,000), Maximum ($2,000–$10,000) and Premium ($10,000–$50,000). Each plan lists its indicative range, proposed duration, benefits and risk information.',
  },
  {
    category: 'Plans & investments',
    q: 'Are returns guaranteed?',
    a: 'No. All plans are proposed demonstration structures pending legal approval. Investments carry risk, including the possible loss of capital, and no return, yield or performance figure is promised or guaranteed.',
  },
  {
    category: 'Plans & investments',
    q: 'Can I invest in a currency other than US dollars?',
    a: 'Yes. Amounts are recorded against a USD base value and may be entered and displayed in USD, GBP, EUR, NGN, CAD, AUD or TRY. Conversion uses a live exchange-rate feed when available, with an indicative baseline shown otherwise.',
  },
  {
    category: 'Demonstration environment',
    q: 'Does this platform accept real money?',
    a: 'No. Real deposits are not accepted, withdrawals are not processed, and no simulated balance represents real money. Financial services would only be offered after the necessary legal and regulatory approvals, verified payment integrations and operational safeguards are in place.',
  },
  {
    category: 'Demonstration environment',
    q: 'Is the sample data in my dashboard real?',
    a: 'Sample customers, plans, transactions and activity are clearly marked as demonstration data. Administrator actions update your dashboard records so you can evaluate the full product experience without any real funds being involved.',
  },
  {
    category: 'Account & security',
    q: 'Who can see my account information?',
    a: 'Customers can only see their own information. Role-based permissions protect the administrator console, and every administrator action is recorded in an audit trail.',
  },
  {
    category: 'Account & security',
    q: 'How are passwords stored?',
    a: 'Passwords are encrypted using a strong one-way key-derivation function before storage. Sessions are managed with signed, HTTP-only cookies and can be revoked on logout or password change.',
  },
  {
    category: 'Account & security',
    q: 'I forgot my password — what should I do?',
    a: 'Use the “Forgot password” link on the sign-in page. You will receive a single-use, time-limited reset link. In this demonstration environment email delivery is simulated and the link is shown directly.',
  },
  {
    category: 'Account & security',
    q: 'How do I contact the support desk?',
    a: 'Use the Contact or Support pages to send a message, or open a tracked support ticket from your client portal. Administrators reply within the portal so you can follow the full conversation history.',
  },
];

export function FaqAccordion({ items, defaultOpen = 0 }: { items: { q: string; a: string }[]; defaultOpen?: number }) {
  return (
    <div className="divide-y divide-mist-200 overflow-hidden rounded-2xl border border-mist-200 bg-white">
      {items.map((it, i) => (
        <details key={i} open={defaultOpen === i} className="group px-5 py-4 sm:px-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-[15px] font-semibold text-navy-900 [&::-webkit-details-marker]:hidden">
            <span>{it.q}</span>
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-mist-300 text-gold-600 transition duration-300 group-open:rotate-45 group-open:border-gold-400 group-open:bg-gold-50">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            </span>
          </summary>
          <p className="mt-3 max-w-3xl pr-8 text-sm leading-relaxed text-slate-600">{it.a}</p>
        </details>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------- Steps -- */
export const STEPS = [
  { n: '01', title: 'Create your account', text: 'Register with your personal details and a secure password. Every account is individual and protected by role-based permissions.' },
  { n: '02', title: 'Verify your email address', text: 'Confirm your email using the time-limited verification link. In the demonstration environment the link is presented directly so you can complete the flow.' },
  { n: '03', title: 'Choose a proposed plan', text: 'Compare the Minimum, Maximum and Premium demonstration tiers, then submit an application in any of seven supported currencies.' },
  { n: '04', title: 'Track, review and learn', text: 'Follow each application, request and decision in your dashboard. Administrators record decisions with notes, and every update appears automatically.' },
];

/* ------------------------------------------------------------- Support form -- */
const CATEGORIES = [
  { value: 'general', label: 'General enquiry' },
  { value: 'account', label: 'Account & access' },
  { value: 'investments', label: 'Investment plans' },
  { value: 'verification', label: 'Verification' },
  { value: 'technical', label: 'Technical support' },
];

export function SupportForm({ defaultCategory = 'general', subjectLabel = 'Subject' }: { defaultCategory?: string; subjectLabel?: string }) {
  const { user, toast } = useApp();
  const isCustomer = user?.role === 'customer';
  const [form, setForm] = useState({
    name: isCustomer ? user!.fullName : '',
    email: user?.email || '',
    subject: '',
    category: defaultCategory,
    message: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ message: string; reference?: string; ticketId?: number } | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = await api.post<{ message?: string; reference?: string; ticket?: { reference?: string; id?: number } }>('/contact', form);
      setSent({
        message: r.message || 'Your message has been received by the support desk.',
        reference: r.reference || r.ticket?.reference,
        ticketId: r.ticket?.id,
      });
      setForm((f) => ({ ...f, subject: '', message: '' }));
      toast('Message sent to the support desk.');
    } catch (err: any) {
      setError(err?.message || 'Unable to send your message.');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-emerald-700"><Icon name="check" /></span>
          <h3 className="font-display text-xl font-semibold text-navy-900">Message received</h3>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-emerald-900">{sent.message}</p>
        {sent.reference && (
          <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-navy-800 ring-1 ring-emerald-200">
            Reference <span className="tabular-nums text-gold-700">{sent.reference}</span>
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className={btn('navy', 'sm')} onClick={() => setSent(null)}>Send another message</button>
          {isCustomer && <Link to="/portal?tab=support" className={btn('outline', 'sm')}>View in support history</Link>}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert kind="error">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name">
          <Input value={form.name} onChange={set('name')} placeholder="Your full name" required disabled={isCustomer} className={isCustomer ? 'opacity-70' : ''} />
        </Field>
        <Field label="Email address">
          <Input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" required disabled={isCustomer} className={isCustomer ? 'opacity-70' : ''} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={subjectLabel}>
          <Input value={form.subject} onChange={set('subject')} placeholder="How can we help?" required minLength={3} maxLength={140} />
        </Field>
        <Field label="Category">
          <Select value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Message">
        <Textarea rows={5} value={form.message} onChange={set('message')} placeholder="Share the details of your enquiry (at least 10 characters)." required minLength={10} maxLength={4000} />
      </Field>
      {isCustomer && <p className="text-xs text-slate-500">Your message will be linked to your registered account so you can track the conversation in your portal.</p>}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" loading={busy} size="lg">Send message</Button>
        <p className="text-xs text-slate-500">Demonstration desk · replies are recorded in the platform.</p>
      </div>
    </form>
  );
}

export { CATEGORIES as SUPPORT_CATEGORIES };
