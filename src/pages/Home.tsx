import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Link } from '../lib/router';
import { useApp } from '../lib/store';
import type { Plan } from '../lib/types';
import { ArrowRight } from '../components/PublicLayout';
import { DemoBadge, StatusBadge, btn } from '../components/kit';
import { FaqAccordion, FAQS, Icon, PlanGrid, SectionHeading, STEPS } from '../components/sections';
import { Reveal } from '../components/ui';

const SERVICES = [
  {
    icon: 'compass',
    title: 'Portfolio structuring',
    text: 'A structured framework for reviewing goals, time horizon and risk tolerance before any allocation decision is considered.',
  },
  {
    icon: 'layers',
    title: 'Structured investment plans',
    text: 'Clearly defined demonstration tiers with transparent ranges, proposed durations, benefits and risk information.',
  },
  {
    icon: 'globe',
    title: 'Multi-currency reporting',
    text: 'Review your records in USD, GBP, EUR, NGN, CAD, AUD or TRY, converted from a USD base at live or indicative rates.',
  },
  {
    icon: 'shield',
    title: 'Transparent governance',
    text: 'Administrator decisions carry notes, every change is logged and your dashboard reflects updates automatically.',
  },
];

const PILLARS = [
  { icon: 'shield', title: 'Security by design', text: 'Encrypted credentials, hardened sessions, role-based access and protected administrator routes.' },
  { icon: 'doc', title: 'Recorded decisions', text: 'Every application, deposit and withdrawal request keeps a reference, status history and reviewer note.' },
  { icon: 'globe', title: 'International by default', text: 'Seven display currencies and a UK-rooted corporate identity built for a global clientele.' },
  { icon: 'users', title: 'Client-first clarity', text: 'Plain-language plan terms, visible risk disclosures and a support history you can revisit any time.' },
];

const AT_A_GLANCE = [
  { label: 'Proposed headquarters', value: 'London, United Kingdom' },
  { label: 'Operating model', value: 'Demonstration platform' },
  { label: 'Reporting currencies', value: 'USD · GBP · EUR · NGN · CAD · AUD · TRY' },
  { label: 'Plan tiers', value: 'Minimum · Maximum · Premium' },
];

export function Home() {
  const { formatMoney, user } = useApp();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api
      .get<{ plans: Plan[] }>('/plans')
      .then((r) => {
        if (alive) setPlans(r.plans || []);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const primaryTarget = user ? (user.role === 'admin' ? '/admin' : '/portal') : '/register';
  const primaryLabel = user ? (user.role === 'admin' ? 'Open admin console' : 'Open your portal') : 'Open an account';

  return (
    <>
      {/* ------------------------------------------------------------- Hero -- */}
      <section className="hero-backdrop relative flex min-h-[100svh] items-center overflow-hidden pb-20 pt-32 text-white lg:min-h-[92vh] lg:pb-28 lg:pt-36">
        <div className="relative z-10 mx-auto grid w-full max-w-7xl gap-14 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <div className="animate-rise inline-flex items-center gap-2.5 rounded-full border border-gold-300/30 bg-white/[0.06] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-200 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-400" />
              London · Investment &amp; Financial Services
            </div>
            <h1 className="animate-rise mt-7 font-display text-[2.6rem] font-semibold leading-[1.04] sm:text-6xl lg:text-[4.35rem]">
              Prudent capital management,
              <br />
              <span className="gold-text italic">built on clarity.</span>
            </h1>
            <p className="animate-rise mt-6 max-w-xl text-base leading-relaxed text-navy-100 sm:text-lg">
              Sterling Crest Capital is a proposed international investment platform combining structured plans, transparent records and a refined
              multi-currency client portal — with a dedicated administrator console for accountable decision-making.
            </p>
            <div className="animate-rise mt-9 flex flex-wrap items-center gap-4">
              <Link to="/plans" className={btn('gold', 'lg')}>
                Explore investment plans <ArrowRight />
              </Link>
              <Link to="/how-it-works" className={btn('outlineLight', 'lg')}>
                See how it works
              </Link>
            </div>
            <dl className="mt-11 grid max-w-xl gap-5 sm:grid-cols-3">
              {[
                ['3', 'Proposed plan tiers'],
                ['7', 'Reporting currencies'],
                ['24/7', 'Portal record access'],
              ].map(([v, l]) => (
                <div key={l} className="border-l border-gold-400/40 pl-4">
                  <dt className="font-display text-3xl font-semibold text-white">{v}</dt>
                  <dd className="mt-1 text-xs uppercase tracking-wider text-navy-200">{l}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Illustrative portal glass card */}
          <div className="relative">
            <div className="glass-dark animate-drift relative rounded-[2rem] p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-200">Client portal · illustrative view</p>
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">Demo</span>
              </div>
              <p className="mt-6 text-[11px] uppercase tracking-[0.2em] text-navy-200">Available balance</p>
              <p className="mt-1 font-display text-[2.6rem] font-semibold leading-none text-white tabular-nums">{formatMoney(8452000)}</p>
              <p className="mt-2 text-[11px] text-navy-300">Illustrative demonstration figure — not a real account and not real money.</p>

              <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                  ['Deposited', 12500000],
                  ['Allocated', 9200000],
                  ['Pending', 1500000],
                ].map(([l, v]) => (
                  <div key={l as string} className="rounded-xl border border-white/10 bg-white/[0.05] p-3">
                    <p className="text-[10px] uppercase tracking-wider text-navy-300">{l}</p>
                    <p className="mt-1 text-sm font-semibold text-white tabular-nums">{formatMoney(v as number)}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6">
                <div className="flex justify-between text-[11px] text-navy-200">
                  <span>Illustrative allocation</span>
                  <span>Demonstration mix</span>
                </div>
                <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-white/10">
                  <span className="w-[28%] bg-gold-400" />
                  <span className="w-[44%] bg-navy-200" />
                  <span className="w-[28%] bg-white/40" />
                </div>
                <div className="mt-2 flex justify-between text-[10px] text-navy-300">
                  <span>Minimum</span>
                  <span>Maximum</span>
                  <span>Premium</span>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-white">Deposit request</p>
                    <p className="text-[11px] text-navy-300">Bank transfer · demonstration ledger</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-white tabular-nums">+{formatMoney(250000)}</p>
                    <StatusBadge status="pending" />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-white">Investment application</p>
                    <p className="text-[11px] text-navy-300">Premium demonstration plan</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-white tabular-nums">{formatMoney(1500000)}</p>
                    <StatusBadge status="approved" />
                  </div>
                </div>
              </div>
            </div>

            <div className="pointer-events-none absolute -bottom-6 -left-4 hidden rotate-[-4deg] items-center gap-3 rounded-2xl border border-gold-300/30 bg-navy-900/90 px-4 py-3 shadow-luxe backdrop-blur sm:flex">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-400/15 text-gold-200">
                <Icon name="lock" className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="text-xs font-semibold text-white">Protected administrator routes</p>
                <p className="text-[11px] text-navy-200">Role-based access · audit trail</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- Introduction -- */}
      <section className="relative bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
            <Reveal>
              <SectionHeading
                eyebrow="Who we are"
                title="A modern approach to private investment management"
                subtitle="Sterling Crest Capital brings together a refined client experience, disciplined plan structure and transparent record-keeping in one integrated platform."
              />
              <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-slate-600">
                <p>
                  From a proposed London headquarters, the firm is designed to serve an international clientele that values clarity, structure and responsive
                  communication. Every screen of the platform — from plan comparison to portfolio records — is built around those principles.
                </p>
                <p>
                  The environment you are viewing is a complete demonstration of the platform: registration, verification, the client portal and the
                  administrator console are fully connected to a live database. Figures and plans are clearly labelled as demonstration data.
                </p>
              </div>
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {PILLARS.map((p) => (
                  <div key={p.title} className="flex gap-3.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-50 text-gold-600 ring-1 ring-gold-100">
                      <Icon name={p.icon} />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-navy-900">{p.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">{p.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>

            <Reveal delay={120}>
              <div className="card-luxe relative overflow-hidden rounded-3xl p-7 sm:p-8">
                <div className="absolute right-0 top-0 h-36 w-36 rounded-full bg-gold-100/60 blur-3xl" aria-hidden="true" />
                <div className="relative">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold-600">At a glance</p>
                  <h3 className="mt-2 font-display text-2xl font-semibold text-navy-900">Corporate profile</h3>
                  <dl className="mt-6 divide-y divide-mist-200">
                    {AT_A_GLANCE.map((row) => (
                      <div key={row.label} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                        <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">{row.label}</dt>
                        <dd className="text-sm font-medium text-navy-900 sm:text-right">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-6 rounded-2xl border border-gold-200/70 bg-gold-50/70 p-4 text-xs leading-relaxed text-gold-700">
                    <p className="font-semibold uppercase tracking-wider">Regulatory position</p>
                    <p className="mt-1.5 text-[#6d5222]">
                      Sterling Crest Capital does not claim any licence, registration or regulatory approval. Plans are proposed demonstration structures pending
                      legal review; no real financial services are offered.
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- Services -- */}
      <section className="relative overflow-hidden bg-mist-50 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <SectionHeading
              align="center"
              eyebrow="Investment services overview"
              title="Everything a considered investor expects, thoughtfully organised"
              subtitle="Four connected capabilities form the core of the Sterling Crest Capital platform."
            />
          </Reveal>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((s, i) => (
              <Reveal key={s.title} delay={i * 80} className="h-full">
                <article className="card-luxe group h-full rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-luxe">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-800 text-gold-300 transition group-hover:bg-gold-400 group-hover:text-navy-900">
                    <Icon name={s.icon} className="h-6 w-6" />
                  </span>
                  <h3 className="mt-5 font-display text-xl font-semibold text-navy-900">{s.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{s.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- Plan preview -- */}
      <section className="relative overflow-hidden bg-navy-900 py-20 text-white sm:py-28">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-gold-400/10 blur-3xl" />
          <div className="absolute -right-20 bottom-0 h-96 w-96 rounded-full bg-navy-400/25 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
            <Reveal>
              <SectionHeading
                tone="light"
                eyebrow="Investment plans"
                title="Three tiers, clearly defined."
                subtitle="Proposed demonstration plans pending legal approval. Each tier sets out its indicative range, proposed duration, benefits and risk information."
              />
            </Reveal>
            <Reveal delay={100}>
              <Link to="/plans" className={btn('outlineLight', 'md', 'shrink-0')}>
                Compare all plans <ArrowRight />
              </Link>
            </Reveal>
          </div>

          <div className="mt-12">
            <PlanGrid plans={plans} loading={loading} />
          </div>

          <p className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs text-navy-200">
            <span className="inline-flex items-center gap-1.5 font-semibold text-gold-200">Important:</span>
            no returns are promised or guaranteed, and no real deposits are accepted in this demonstration environment.
          </p>
        </div>
      </section>

      {/* ---------------------------------------------------------- How it works -- */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <SectionHeading
              align="center"
              eyebrow="How the platform works"
              title="From registration to informed review in four steps"
              subtitle="A guided path with a recorded, reviewable trail at every stage."
            />
          </Reveal>
          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 90} className="h-full">
                <article className="relative h-full rounded-2xl border border-mist-200 bg-mist-50/70 p-6">
                  <span className="font-display text-4xl font-semibold text-gold-400">{s.n}</span>
                  <h3 className="mt-3 font-display text-xl font-semibold text-navy-900">{s.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{s.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
          <div className="mt-10 flex justify-center">
            <Link to="/how-it-works" className={btn('navy', 'md')}>
              Read the full process <ArrowRight />
            </Link>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- FAQ preview -- */}
      <section className="bg-mist-50 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <Reveal>
              <SectionHeading
                eyebrow="Frequently asked questions"
                title="Answers before you commit"
                subtitle="Straightforward information about plans, security, currencies and the demonstration environment."
              />
              <div className="mt-8">
                <Link to="/faq" className={btn('navy', 'md')}>
                  View all FAQs <ArrowRight />
                </Link>
              </div>
              <div className="mt-8 flex items-start gap-3 rounded-2xl border border-mist-200 bg-white p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold-50 text-gold-600">
                  <Icon name="mail" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy-900">Still have a question?</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    The client services desk responds through the support centre, with a full conversation history.
                  </p>
                  <Link to="/support" className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-gold-700 hover:text-gold-600">
                    Contact support <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </Reveal>
            <Reveal delay={120}>
              <FaqAccordion items={FAQS.slice(0, 6)} />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- Support band -- */}
      <section className="bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <div className="page-backdrop relative overflow-hidden rounded-[2rem] px-6 py-12 text-white sm:px-12 sm:py-16">
              <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
                <div>
                  <DemoBadge label="Client services" />
                  <h2 className="mt-5 max-w-2xl font-display text-3xl font-semibold leading-tight sm:text-4xl">
                    A support desk designed for considered conversations
                  </h2>
                  <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-navy-100">
                    Every enquiry receives a tracked reference. Questions sent from the portal are stored in your support history alongside the
                    administrator&apos;s response, so nothing is lost in transit.
                  </p>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <Link to="/support" className={btn('gold', 'md')}>
                      Open the support centre
                    </Link>
                    <Link to="/contact" className={btn('outlineLight', 'md')}>
                      Contact us
                    </Link>
                  </div>
                </div>
                <div className="grid gap-3">
                  {[
                    { icon: 'clock', t: 'Tracked requests', d: 'Each message receives a reference and status.' },
                    { icon: 'doc', t: 'Full conversation history', d: 'Follow replies within your portal at any time.' },
                    { icon: 'users', t: 'Administrator responses', d: 'Replies are logged by the client services desk.' },
                  ].map((x) => (
                    <div key={x.t} className="flex items-center gap-3.5 rounded-2xl border border-white/12 bg-white/[0.05] px-4 py-3.5 backdrop-blur">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-400/15 text-gold-200">
                        <Icon name={x.icon} />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-white">{x.t}</p>
                        <p className="text-xs text-navy-200">{x.d}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------- Final CTA -- */}
      <section className="relative overflow-hidden bg-mist-50 py-20 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <Reveal>
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-600">Begin your evaluation</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-navy-900 sm:text-[2.7rem]">
              Experience the complete Sterling Crest Capital platform
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-600">
              Registration takes a few moments. Explore your personal dashboard, submit demonstration applications and watch administrator decisions flow
              through in real time.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link to={primaryTarget} className={btn('gold', 'lg')}>
                {primaryLabel} <ArrowRight />
              </Link>
              {!user && (
                <Link to="/login" className={btn('outline', 'lg')}>
                  Sign in to your account
                </Link>
              )}
            </div>
            <p className="mt-6 text-xs text-slate-500">Demonstration environment · no real deposits, withdrawals or investment performance.</p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
