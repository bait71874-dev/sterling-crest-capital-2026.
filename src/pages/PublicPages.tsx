import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { Link } from '../lib/router';
import { useApp } from '../lib/store';
import type { Plan, Ticket } from '../lib/types';
import { ArrowRight } from '../components/PublicLayout';
import { Alert, DemoBadge, Field, Select, StatusBadge, btn, fmtDay } from '../components/kit';
import { FAQS, FaqAccordion, Icon, PageHero, PlanGrid, SectionHeading, STEPS, SUPPORT_CATEGORIES, SupportForm } from '../components/sections';
import { Reveal, Spinner } from '../components/ui';

/* ================================================================ About -- */
const VALUES = [
  { icon: 'shield', title: 'Integrity first', text: 'We describe what the platform is — and what it is not. No invented approvals, no promised performance, no fine print surprises.' },
  { icon: 'doc', title: 'Accountability', text: 'Administrator actions are carried with notes and written to an audit trail. Customers can review their own activity at any time.' },
  { icon: 'compass', title: 'Clarity over complexity', text: 'Plan terms, risk information and status updates are written in plain language and surfaced where decisions are made.' },
  { icon: 'globe', title: 'Global perspective', text: 'Built for an international clientele with seven reporting currencies and a consistent experience on every screen size.' },
];

const PROFILE = [
  ['Company name', 'Sterling Crest Capital'],
  ['Proposed headquarters', 'London, United Kingdom'],
  ['Industry', 'Investment and financial services'],
  ['Platform status', 'Demonstration environment'],
  ['Reporting currencies', 'USD, GBP, EUR, NGN, CAD, AUD, TRY'],
  ['Plan tiers', 'Minimum · Maximum · Premium (proposed)'],
];

const TIMELINE = [
  { phase: 'Foundation', title: 'Brand and experience design', text: 'A London-rooted identity built around navy, gold and soft grey, with typography chosen to feel institutional and calm.' },
  { phase: 'Platform', title: 'Client portal and administrator console', text: 'Registration, verification, dashboards, application workflows, transactions, notifications, support and audit logs — connected end to end.' },
  { phase: 'Assurance', title: 'Demonstration data and disclosures', text: 'Sample profiles, records and plan structures are clearly marked as demonstration data so expectations stay accurate.' },
  { phase: 'Path forward', title: 'Legal and regulatory review', text: 'Real financial services would only be enabled after the necessary approvals, verified payment integrations and operational safeguards exist.' },
];

export function About() {
  return (
    <>
      <PageHero
        eyebrow="About us"
        title={
          <>
            An investment house built around <span className="gold-text italic">trust and transparency.</span>
          </>
        }
        subtitle="Sterling Crest Capital is a proposed London-based investment and financial services firm. This platform demonstrates how a modern private-client experience should feel."
      >
        <div className="flex flex-wrap gap-4">
          <Link to="/plans" className={btn('gold', 'md')}>
            Explore plans <ArrowRight />
          </Link>
          <Link to="/contact" className={btn('outlineLight', 'md')}>
            Contact the team
          </Link>
        </div>
      </PageHero>

      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <Reveal>
            <SectionHeading eyebrow="Our story" title="A deliberate approach to wealth and capital" />
            <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-slate-600">
              <p>
                Sterling Crest Capital was conceived as a response to a simple observation: private investors deserve the same clarity and quality of
                experience that institutions take for granted. The platform you are using brings together structured investment plans, a personal client
                portal and a disciplined administrator console in one cohesive environment.
              </p>
              <p>
                Every figure in the demonstration environment — balances, applications, transactions and notifications — is sample data, clearly marked.
                Registration, verification, the client dashboard and the administrator dashboard are fully functional and backed by a live database, so the
                complete workflow can be evaluated honestly.
              </p>
              <p>
                We do not claim any licence, registration or regulatory approval, and we do not present company history or performance that does not exist.
                Plans are described as proposed demonstration structures until legally approved financial products are established.
              </p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {VALUES.map((v) => (
                <div key={v.title} className="rounded-2xl border border-mist-200 bg-mist-50/70 p-5">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-800 text-gold-300">
                    <Icon name={v.icon} />
                  </span>
                  <h3 className="mt-3.5 font-display text-lg font-semibold text-navy-900">{v.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{v.text}</p>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={120}>
            <div className="card-luxe rounded-3xl p-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold-600">Corporate profile</p>
              <h3 className="mt-2 font-display text-2xl font-semibold text-navy-900">Sterling Crest Capital at a glance</h3>
              <dl className="mt-6 divide-y divide-mist-200">
                {PROFILE.map(([k, v]) => (
                  <div key={k} className="py-3.5">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k}</dt>
                    <dd className="mt-1 text-sm font-medium text-navy-900">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 rounded-2xl border border-gold-200/70 bg-gold-50/70 p-4 text-xs leading-relaxed text-[#6d5222]">
                <p className="font-semibold uppercase tracking-wider text-gold-700">Important notice</p>
                <p className="mt-1.5">
                  This is a demonstration environment. No real deposits are accepted, no withdrawals are processed and no balance shown represents real money.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="bg-navy-900 py-20 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <SectionHeading tone="light" align="center" eyebrow="Our approach" title="How the firm is being built" subtitle="Four deliberate stages keep promises aligned with reality." />
          </Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {TIMELINE.map((t, i) => (
              <Reveal key={t.phase} delay={i * 90} className="h-full">
                <article className="h-full rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-300">{t.phase}</p>
                  <h3 className="mt-2 font-display text-xl font-semibold text-white">{t.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-navy-200">{t.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/* ================================================================ Plans -- */
const COMPARISON_ROWS = [
  { label: 'Indicative range', get: (p: Plan) => `$${(p.minAmountUsdMinor / 100).toLocaleString('en-US')} – $${(p.maxAmountUsdMinor / 100).toLocaleString('en-US')}` },
  { label: 'Proposed duration', get: (p: Plan) => `${p.durationDays} days` },
  { label: 'Description', get: (p: Plan) => p.description },
  { label: 'Benefits', get: (p: Plan) => p.benefits.join(' · ') },
  { label: 'Risk information', get: (p: Plan) => p.riskInfo },
];

export function Plans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api.get<{ plans: Plan[] }>('/plans').then((r) => alive && setPlans(r.plans || [])).catch((e) => alive && setError(e?.message || 'Unable to load plans.')).finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  return (
    <>
      <PageHero
        eyebrow="Investment plans"
        title={
          <>
            Proposed plans, <span className="gold-text italic">transparently presented.</span>
          </>
        }
        subtitle="Three demonstration tiers set out indicative ranges, proposed durations, benefits and risk information. Displayed amounts convert from a USD base into your chosen currency."
      >
        <div className="flex flex-wrap items-center gap-3">
          <DemoBadge label="Proposed demonstration plans" />
          <span className="text-xs text-navy-200">Pending legal approval · no returns promised or guaranteed</span>
        </div>
      </PageHero>

      <section className="relative -mt-10 pb-20 sm:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {error && <Alert kind="error">{error}</Alert>}
          <PlanGrid plans={plans} loading={loading} />
        </div>
      </section>

      <section className="bg-mist-50 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <SectionHeading align="center" eyebrow="Side-by-side" title="Compare the tiers at a glance" subtitle="All plans are proposed demonstration structures. Nothing on this page constitutes a financial promotion or offer of real investment." />
          </Reveal>
          {loading ? (
            <div className="mt-10 flex justify-center"><Spinner className="h-6 w-6 text-gold-500" /></div>
          ) : plans.length ? (
            <Reveal delay={80}>
              <div className="thin-scroll mt-10 overflow-x-auto rounded-2xl border border-mist-200 bg-white shadow-sm">
                <table className="w-full min-w-[46rem] text-left text-sm">
                  <thead>
                    <tr className="border-b border-mist-200 bg-white/80">
                      <th className="px-5 py-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Plan detail</th>
                      {plans.map((p) => (
                        <th key={p.id} className="px-5 py-4 font-display text-lg font-semibold text-navy-900">{p.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-mist-200">
                    {COMPARISON_ROWS.map((row) => (
                      <tr key={row.label} className="align-top">
                        <td className="w-44 px-5 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500">{row.label}</td>
                        {plans.map((p) => (
                          <td key={p.id} className="px-5 py-4 leading-relaxed text-navy-800">{row.get(p)}</td>
                        ))}
                      </tr>
                    ))}
                    <tr>
                      <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500">Application</td>
                      {plans.map((p) => {
                        const href = `#/login?next=${encodeURIComponent('/portal?tab=invest')}`;
                        return (
                          <td key={p.id} className="px-5 py-4">
                            <Link to={href.replace('#', '')} className={btn('navy', 'sm')}>
                              Apply now
                            </Link>
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </Reveal>
          ) : (
            <p className="mt-10 text-center text-sm text-slate-500">No plans are currently published.</p>
          )}
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <Reveal>
            <div className="rounded-3xl border border-gold-200/70 bg-gold-50/70 p-7 sm:p-9">
              <h2 className="font-display text-2xl font-semibold text-navy-900">Risk notice</h2>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#5c4520]">
                <li>• Investments carry risk, including the possible loss of the amount invested. Any future returns are not guaranteed.</li>
                <li>• All plans shown are proposed demonstration structures, not legally approved financial products.</li>
                <li>• This demonstration environment accepts no real deposits and processes no real withdrawals.</li>
                <li>• Currency conversions use a live feed where available and an indicative baseline otherwise; final figures could differ in a live environment.</li>
                <li>• No content on this platform constitutes investment, legal or tax advice.</li>
              </ul>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

/* ============================================================ How it works -- */
const WORKFLOW_DETAIL = [
  { icon: 'wallet', title: 'Deposit requests', points: ['Choose an amount in your display currency', 'Select bank transfer, card or digital wallet', 'Add an optional reference and submit for review', 'An administrator approves or rejects with a note; approved requests post to your demonstration balance'] },
  { icon: 'layers', title: 'Investment applications', points: ['Pick one of the active plans and an amount within its range', 'Submit a note describing your intent', 'Track status: pending, active, completed or rejected', 'Once active, your dashboard shows the proposed maturity date'] },
  { icon: 'chart', title: 'Withdrawal requests', points: ['Request an amount against your available demonstration balance', 'Provide a destination and method', 'An administrator reviews and records a decision with a note', 'Your dashboard, notifications and transaction history update automatically'] },
];

export function HowItWorks() {
  const { user } = useApp();
  const target = user ? (user.role === 'admin' ? '/admin' : '/portal') : '/register';
  return (
    <>
      <PageHero
        eyebrow="How it works"
        title={
          <>
            A considered process, <span className="gold-text italic">clearly documented.</span>
          </>
        }
        subtitle="From registration to administrator review, every step is visible in your dashboard with references, statuses and decision notes."
      />

      <section className="bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <SectionHeading align="center" eyebrow="Four steps" title="From account to informed review" />
          </Reveal>
          <ol className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 90} className="h-full">
                <li className="relative h-full rounded-2xl border border-mist-200 bg-mist-50/70 p-6">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-800 font-display text-xl font-semibold text-gold-300">{s.n}</span>
                  <h3 className="mt-4 font-display text-xl font-semibold text-navy-900">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.text}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-mist-50 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <SectionHeading eyebrow="Inside the portal" title="What happens after you submit a request" subtitle="Each request type follows a recorded path with administrator review and automatic updates." />
          </Reveal>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {WORKFLOW_DETAIL.map((w, i) => (
              <Reveal key={w.title} delay={i * 90} className="h-full">
                <article className="card-luxe h-full rounded-2xl p-6">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gold-50 text-gold-600 ring-1 ring-gold-100">
                    <Icon name={w.icon} />
                  </span>
                  <h3 className="mt-4 font-display text-xl font-semibold text-navy-900">{w.title}</h3>
                  <ul className="mt-3 space-y-2.5">
                    {w.points.map((p) => (
                      <li key={p} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-600">
                        <span className="mt-0.5 grid h-4.5 w-4.5 shrink-0 place-items-center rounded-full bg-navy-800 text-gold-300">
                          <Icon name="check" className="h-3 w-3" />
                        </span>
                        {p}
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy-900 py-20 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <Reveal>
              <SectionHeading tone="light" eyebrow="Currency conversion" title="Seven display currencies, one transparent base" subtitle="Amounts are stored against a USD base value. Your display currency is a preference that can be changed at any time." />
              <div className="mt-6 inline-flex flex-wrap gap-2">
                {['USD', 'GBP', 'EUR', 'NGN', 'CAD', 'AUD', 'TRY'].map((c) => (
                  <span key={c} className="rounded-full border border-gold-300/30 bg-white/[0.05] px-3.5 py-1.5 text-xs font-semibold tracking-wider text-gold-200">{c}</span>
                ))}
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:p-7">
                {[
                  { icon: 'globe', t: 'Live exchange-rate feed', d: 'When enabled and reachable, conversions use a published reference feed with its source and timestamp shown.' },
                  { icon: 'clock', t: 'Indicative baseline', d: 'If the feed is unavailable, clearly labelled indicative rates keep figures meaningful without pretending to be live.' },
                  { icon: 'doc', t: 'Recorded at submission', d: 'Each request stores the currency and converted display amount from the time it was submitted.' },
                ].map((x) => (
                  <div key={x.t} className="flex gap-3.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-400/15 text-gold-200"><Icon name={x.icon} /></span>
                    <div>
                      <p className="text-sm font-semibold text-white">{x.t}</p>
                      <p className="mt-1 text-xs leading-relaxed text-navy-200">{x.d}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <Reveal>
            <h2 className="font-display text-3xl font-semibold text-navy-900 sm:text-4xl">Ready to walk through the process?</h2>
            <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-slate-600">
              Open an account to explore the client portal, or sign in to the administrator console if you already hold administrator access.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link to={target} className={btn('gold', 'lg')}>
                {user ? 'Continue to your dashboard' : 'Open an account'} <ArrowRight />
              </Link>
              <Link to="/plans" className={btn('outline', 'lg')}>View investment plans</Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

/* ============================================================ Why choose us -- */
const REASONS = [
  { icon: 'shield', title: 'Security by design', text: 'Encrypted password storage, hardened HTTP-only sessions, role-based permissions and protected administrator routes. Customers only ever see their own information.' },
  { icon: 'layers', title: 'Beautifully clear plans', text: 'Every tier clearly states its indicative range, proposed duration, benefits and risk information — with no returns promised or guaranteed.' },
  { icon: 'globe', title: 'Multi-currency by default', text: 'View figures in USD, GBP, EUR, NGN, CAD, AUD or TRY. Live exchange rates are used where available, with an indicative baseline otherwise.' },
  { icon: 'doc', title: 'Records that tell the story', text: 'Applications, deposits and withdrawals each keep a reference, decision note and reviewer. Account activity and notifications keep you up to date.' },
  { icon: 'users', title: 'Support with history', text: 'A professional support centre with a contact form, tracked requests and full conversation history alongside administrator responses.' },
  { icon: 'check', title: 'Honest demonstration data', text: 'Sample records are clearly labelled. This environment accepts no real deposits and processes no real withdrawals.' },
];

const EXPECTATIONS = [
  ['Transparent plan terms', 'Every plan shows range, duration, benefits and risk information'],
  ['Documented administrator decisions', 'Approve or reject actions carry a note and appear in the audit log'],
  ['Automatic dashboard updates', 'Administrator changes are reflected in the relevant client dashboard'],
  ['Isolated customer data', 'Role-based permissions ensure customers only see their own records'],
  ['Seven reporting currencies', 'USD, GBP, EUR, NGN, CAD, AUD and TRY conversion from a USD base'],
  ['Realistic demonstration environment', 'Sample data is marked as demonstration data throughout'],
];

export function WhyChooseUs() {
  return (
    <>
      <PageHero
        eyebrow="Why choose us"
        title={
          <>
            The details that make a financial platform <span className="gold-text italic">trustworthy.</span>
          </>
        }
        subtitle="Sterling Crest Capital is designed around six commitments — each one visible in the way the platform itself behaves."
      />
      <section className="bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {REASONS.map((r, i) => (
              <Reveal key={r.title} delay={i * 70} className="h-full">
                <article className="card-luxe group h-full rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-luxe">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-800 text-gold-300 transition group-hover:bg-gold-400 group-hover:text-navy-900">
                    <Icon name={r.icon} className="h-6 w-6" />
                  </span>
                  <h3 className="mt-5 font-display text-xl font-semibold text-navy-900">{r.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{r.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-mist-50 py-20 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <Reveal>
            <SectionHeading align="center" eyebrow="What you can expect" title="Standards built into the platform" />
          </Reveal>
          <Reveal delay={100}>
            <div className="mt-10 overflow-hidden rounded-2xl border border-mist-200 bg-white">
              <table className="w-full text-left text-sm">
                <tbody className="divide-y divide-mist-200">
                  {EXPECTATIONS.map(([k, v]) => (
                    <tr key={k}>
                      <td className="w-56 px-5 py-4 align-top text-xs font-semibold uppercase tracking-wider text-gold-700 sm:w-72">{k}</td>
                      <td className="px-5 py-4 leading-relaxed text-navy-800">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link to="/plans" className={btn('gold', 'md')}>Explore investment plans <ArrowRight /></Link>
            <Link to="/register" className={btn('outline', 'md')}>Open an account</Link>
          </div>
        </div>
      </section>
    </>
  );
}

/* ==================================================================== FAQ -- */
export function FAQPage() {
  const categories = useMemo(() => ['All', ...Array.from(new Set(FAQS.map((f) => f.category)))], []);
  const [cat, setCat] = useState('All');
  const items = cat === 'All' ? FAQS : FAQS.filter((f) => f.category === cat);
  return (
    <>
      <PageHero
        eyebrow="Frequently asked questions"
        title={
          <>
            Everything you may want to <span className="gold-text italic">ask first.</span>
          </>
        }
        subtitle="Clear answers about the demonstration environment, plans, currencies, account security and support."
      />
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${cat === c ? 'bg-navy-800 text-white' : 'bg-mist-100 text-navy-700 hover:bg-mist-200'}`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="mt-7">
            <FaqAccordion items={items} defaultOpen={-1} />
          </div>
          <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-mist-200 bg-mist-50 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-display text-xl font-semibold text-navy-900">Didn&apos;t find your answer?</p>
              <p className="mt-1 text-sm text-slate-600">Send a question to the client services desk — every enquiry is tracked with a reference.</p>
            </div>
            <Link to="/support" className={btn('gold', 'md', 'shrink-0')}>Contact support <ArrowRight /></Link>
          </div>
        </div>
      </section>
    </>
  );
}

/* ================================================================= Support -- */
export function SupportPage() {
  const { user } = useApp();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  useEffect(() => {
    if (!user || user.role !== 'customer') {
      setTickets([]);
      return;
    }
    let alive = true;
    setLoadingTickets(true);
    api
      .get<{ tickets: Ticket[] }>('/customer/support')
      .then((r) => alive && setTickets(r.tickets || []))
      .catch(() => {})
      .finally(() => alive && setLoadingTickets(false));
    return () => { alive = false; };
  }, [user]);

  return (
    <>
      <PageHero
        eyebrow="Customer support"
        title={
          <>
            A client services desk that <span className="gold-text italic">remembers every conversation.</span>
          </>
        }
        subtitle="Send an enquiry below, browse common questions, or sign in to follow your support history in the client portal."
      />
      <section className="relative -mt-8 bg-white pb-20 sm:pb-24">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Reveal>
            <div className="card-luxe rounded-3xl p-6 sm:p-8">
              <h2 className="font-display text-2xl font-semibold text-navy-900">Send a message to the support desk</h2>
              <p className="mt-1.5 text-sm text-slate-600">We aim to respond clearly and promptly. Signed-in clients receive a tracked support request in their portal.</p>
              <div className="mt-6">
                <SupportForm />
              </div>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="space-y-5">
              <div className="rounded-3xl border border-mist-200 bg-mist-50 p-6">
                <h3 className="font-display text-xl font-semibold text-navy-900">Support channels</h3>
                <ul className="mt-4 space-y-4">
                  {[
                    { icon: 'mail', t: 'Email', d: 'support@sterlingcrestcapital.example', s: 'Evaluated in the platform — demonstration address.' },
                    { icon: 'pin', t: 'Proposed headquarters', d: 'London, United Kingdom', s: 'Demonstration location — no walk-in office is represented.' },
                    { icon: 'clock', t: 'Client services hours', d: 'Monday – Friday, 09:00 – 18:00 (London time)', s: 'Messages can be sent at any time and are tracked.' },
                  ].map((x) => (
                    <li key={x.t} className="flex gap-3.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-gold-600 ring-1 ring-mist-200"><Icon name={x.icon} /></span>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{x.t}</p>
                        <p className="text-sm font-medium text-navy-900">{x.d}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{x.s}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-3xl border border-mist-200 bg-white p-6">
                <h3 className="font-display text-xl font-semibold text-navy-900">Popular questions</h3>
                <ul className="mt-3 divide-y divide-mist-200">
                  {FAQS.slice(0, 4).map((f) => (
                    <li key={f.q} className="py-3 text-sm">
                      <Link to="/faq" className="flex items-center justify-between gap-3 font-medium text-navy-800 transition hover:text-gold-700">
                        <span>{f.q}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-gold-500" />
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link to="/faq" className={btn('navy', 'sm', 'mt-4 w-full')}>Browse the full FAQ</Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {user?.role === 'customer' && (
        <section className="bg-mist-50 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <SectionHeading eyebrow="Your support history" title="Recent support requests" subtitle="Follow replies from the client services desk. Full conversations live in your portal." />
              <Link to="/portal?tab=support" className={btn('navy', 'md', 'shrink-0')}>Open in portal <ArrowRight /></Link>
            </div>
            <div className="mt-7 grid gap-4">
              {loadingTickets && <div className="flex justify-center py-6"><Spinner className="h-6 w-6 text-gold-500" /></div>}
              {!loadingTickets && !tickets.length && (
                <div className="rounded-2xl border border-dashed border-mist-300 bg-white p-6 text-sm text-slate-500">No support requests yet. Send a message above and it will appear here.</div>
              )}
              {tickets.slice(0, 4).map((t) => (
                <div key={t.id} className="rounded-2xl border border-mist-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-navy-900">{t.subject}</p>
                      <p className="mt-0.5 text-xs text-slate-500">Reference {t.reference} · updated {fmtDay(t.updatedAt)} · {t.messages.length} message{t.messages.length === 1 ? '' : 's'}</p>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>
                  {t.messages.length > 0 && (
                    <p className="mt-3 rounded-xl bg-mist-50 px-4 py-3 text-sm leading-relaxed text-slate-700">
                      <span className="font-semibold text-navy-800">{t.messages[t.messages.length - 1].senderName}: </span>
                      {t.messages[t.messages.length - 1].body.slice(0, 220)}
                      {t.messages[t.messages.length - 1].body.length > 220 ? '…' : ''}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

/* ================================================================= Contact -- */
const CONTACT_CARDS = [
  { icon: 'pin', t: 'Proposed headquarters', lines: ['Sterling Crest Capital', 'London, United Kingdom'] },
  { icon: 'mail', t: 'Client services', lines: ['support@sterlingcrestcapital.example', 'Response recorded in the platform'] },
  { icon: 'clock', t: 'Office hours', lines: ['Monday – Friday', '09:00 – 18:00 London time'] },
];

export function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact us"
        title={
          <>
            Start a conversation with <span className="gold-text italic">Sterling Crest Capital.</span>
          </>
        }
        subtitle="Whether you are evaluating the platform or have a question about your account, the client services desk is here to help."
      />
      <section className="relative -mt-8 bg-white pb-20 sm:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-5 md:grid-cols-3">
            {CONTACT_CARDS.map((c, i) => (
              <Reveal key={c.t} delay={i * 80}>
                <div className="card-luxe h-full rounded-2xl p-6">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-navy-800 text-gold-300"><Icon name={c.icon} /></span>
                  <h3 className="mt-4 font-display text-xl font-semibold text-navy-900">{c.t}</h3>
                  {c.lines.map((l) => (
                    <p key={l} className="mt-1 text-sm text-slate-600 first-of-type:mt-2">{l}</p>
                  ))}
                </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
            <Reveal>
              <div className="card-luxe rounded-3xl p-6 sm:p-8">
                <h2 className="font-display text-2xl font-semibold text-navy-900">Send us a message</h2>
                <p className="mt-1.5 text-sm text-slate-600">Every enquiry receives a tracked reference. Signed-in clients can also follow replies in the support centre.</p>
                <div className="mt-6">
                  <SupportForm />
                </div>
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="page-backdrop relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-7 text-white sm:p-8">
                <div className="relative z-10">
                  <DemoBadge label="Demonstration details" />
                  <h3 className="mt-5 font-display text-3xl font-semibold leading-tight">London-rooted, internationally minded.</h3>
                  <p className="mt-3 text-sm leading-relaxed text-navy-100">
                    Sterling Crest Capital&apos;s proposed headquarters is in London, United Kingdom. Contact details on this page are demonstration placeholders —
                    no physical office or telephone line is represented.
                  </p>
                </div>
                <div className="relative z-10 mt-8 space-y-3">
                  {[
                    ['Industry', 'Investment and financial services'],
                    ['Enquiries handled via', 'Contact form and client portal'],
                    ['Languages', 'English (demonstration)'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3">
                      <span className="text-xs uppercase tracking-wider text-navy-200">{k}</span>
                      <span className="text-sm font-medium text-white">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}

/* =========================================================== Announcements -- */
interface PublicAnnouncement {
  id: number;
  title: string;
  body: string;
  createdAt: string;
}

export function AnnouncementsPage() {
  const [items, setItems] = useState<PublicAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    api
      .get<{ announcements: PublicAnnouncement[] }>('/announcements')
      .then((r) => alive && setItems(r.announcements || []))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  return (
    <>
      <PageHero
        eyebrow="Announcements"
        title={
          <>
            Company announcements and <span className="gold-text italic">platform updates.</span>
          </>
        }
        subtitle="Official notices published by the Sterling Crest Capital administrator console."
      />
      <section className="relative -mt-8 bg-white pb-20 sm:pb-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          {loading && <div className="flex justify-center py-10"><Spinner className="h-6 w-6 text-gold-500" /></div>}
          {!loading && !items.length && (
            <div className="rounded-2xl border border-dashed border-mist-300 p-10 text-center text-sm text-slate-500">No announcements have been published yet.</div>
          )}
          <div className="space-y-5">
            {items.map((a, i) => (
              <Reveal key={a.id} delay={i * 60}>
                <article className="card-luxe rounded-2xl p-6 sm:p-7">
                  <div className="flex flex-wrap items-center gap-3">
                    <DemoBadge label="Official notice" />
                    <span className="text-xs text-slate-500">{fmtDay(a.createdAt)}</span>
                  </div>
                  <h2 className="mt-3 font-display text-2xl font-semibold text-navy-900">{a.title}</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{a.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export { SUPPORT_CATEGORIES, Field, Select };
