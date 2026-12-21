import { useEffect, useState, type ReactNode } from 'react';
import { Link, useRoute } from '../lib/router';
import { useApp } from '../lib/store';
import { CurrencySelect, Logo, btn } from './kit';

const NAV = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About Us' },
  { to: '/plans', label: 'Investment Plans' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/why-choose-us', label: 'Why Choose Us' },
  { to: '/faq', label: 'FAQ' },
  { to: '/support', label: 'Support' },
  { to: '/contact', label: 'Contact' },
];

function ArrowRight({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  const { path } = useRoute();
  const { user } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [path]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const isActive = (to: string) => (to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`));
  const portalTarget = user?.role === 'admin' ? '/admin' : '/portal';
  const solid = scrolled || open;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          solid
            ? 'border-b border-white/10 bg-navy-950/92 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl'
            : 'bg-transparent'
        }`}
      >
        <div className="mx-auto flex h-[4.75rem] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="shrink-0" onClick={() => setOpen(false)}>
            <Logo tone="light" />
          </Link>

          <nav className="hidden items-center gap-6 xl:flex" aria-label="Primary">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className={`relative text-[13px] font-medium tracking-wide transition-colors ${
                  isActive(n.to) ? 'text-gold-300' : 'text-white/80 hover:text-white'
                }`}
              >
                {n.label}
                {isActive(n.to) && <span className="absolute -bottom-2 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold-400 to-transparent" />}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-3 xl:flex">
            <CurrencySelect tone="dark" />
            {user ? (
              <Link to={portalTarget} className={btn('outlineLight', 'sm')}>
                {user.role === 'admin' ? 'Admin Console' : 'Client Portal'}
              </Link>
            ) : (
              <Link to="/login" className="rounded-full px-3 py-2 text-[13px] font-medium text-white/85 transition hover:text-gold-200">
                Sign In
              </Link>
            )}
            {!user && (
              <Link to="/register" className={btn('gold', 'sm', 'px-4')}>
                Open Account
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:border-gold-300/50 xl:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 6l12 12M18 6L6 18" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
            )}
          </button>
        </div>

        {open && (
          <div className="animate-rise xl:hidden">
            <div className="thin-scroll max-h-[calc(100vh-4.75rem)] overflow-y-auto border-t border-white/10 bg-navy-950/97 px-4 pb-8 pt-4 backdrop-blur-xl sm:px-6">
              <nav className="flex flex-col" aria-label="Mobile">
                {NAV.map((n) => (
                  <Link
                    key={n.to}
                    to={n.to}
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between border-b border-white/8 py-3.5 text-[15px] font-medium transition ${
                      isActive(n.to) ? 'text-gold-300' : 'text-white/85 hover:text-white'
                    }`}
                  >
                    {n.label}
                    <ArrowRight className={`h-4 w-4 ${isActive(n.to) ? 'text-gold-300' : 'text-white/35'}`} />
                  </Link>
                ))}
              </nav>
              <div className="mt-6 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-white/50">Display currency</span>
                <CurrencySelect tone="dark" />
              </div>
              <div className="mt-5 grid gap-3">
                {user ? (
                  <Link to={portalTarget} onClick={() => setOpen(false)} className={btn('gold', 'md')}>
                    {user.role === 'admin' ? 'Open admin console' : 'Open client portal'}
                  </Link>
                ) : (
                  <>
                    <Link to="/register" onClick={() => setOpen(false)} className={btn('gold', 'md')}>
                      Open an account
                    </Link>
                    <Link to="/login" onClick={() => setOpen(false)} className={btn('outlineLight', 'md')}>
                      Sign in
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="relative overflow-hidden bg-navy-950 text-navy-100">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -top-40 right-[-10%] h-[420px] w-[420px] rounded-full bg-gold-400/8 blur-3xl" />
          <div className="absolute bottom-[-30%] left-[-5%] h-[380px] w-[380px] rounded-full bg-navy-400/20 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-[1.35fr_0.85fr_0.95fr_1fr]">
            <div>
              <Logo tone="light" />
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-navy-200">
                Sterling Crest Capital is a proposed international investment and financial services platform headquartered in London, United Kingdom.
              </p>
              <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-gold-300/25 bg-white/5 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-200">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></svg>
                London, United Kingdom
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">Company</h4>
              <ul className="mt-5 space-y-3 text-sm">
                {[
                  { to: '/about', label: 'About Us' },
                  { to: '/plans', label: 'Investment Plans' },
                  { to: '/how-it-works', label: 'How It Works' },
                  { to: '/why-choose-us', label: 'Why Choose Us' },
                ].map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="text-navy-100/85 transition hover:text-gold-200">{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">Client Services</h4>
              <ul className="mt-5 space-y-3 text-sm">
                {[
                  { to: '/faq', label: 'Frequently Asked Questions' },
                  { to: '/support', label: 'Customer Support' },
                  { to: '/contact', label: 'Contact Us' },
                  { to: '/login', label: 'Client Login' },
                  { to: '/register', label: 'Open an Account' },
                ].map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="text-navy-100/85 transition hover:text-gold-200">{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">Headquarters</h4>
              <p className="mt-5 text-sm leading-relaxed text-navy-100/85">
                Proposed head office<br />
                London, United Kingdom
              </p>
              <p className="mt-3 text-sm leading-relaxed text-navy-100/85">
                Client services desk<br />
                <span className="text-gold-200">clientservices@sterlingcrestcapital.example</span>
              </p>
              <p className="mt-3 text-xs leading-relaxed text-navy-300">
                Support requests are tracked through the secure client portal and support centre.
              </p>
            </div>
          </div>

          <div className="mt-12 rounded-2xl border border-gold-300/15 bg-white/[0.03] p-5 text-xs leading-relaxed text-navy-200">
            <p className="font-semibold uppercase tracking-[0.18em] text-gold-300">Risk and demonstration notice</p>
            <p className="mt-2">
              Sterling Crest Capital is presented as a demonstration platform. Investment plans shown are proposed demonstration structures pending legal
              approval. Investments carry risk, including the possible loss of capital; no returns are promised or guaranteed. No real deposits are accepted,
              no withdrawals are processed and no simulated balance represents real money. Financial services would only be offered after the necessary legal
              and regulatory approvals, verified payment integrations and operational safeguards are in place.
            </p>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-navy-300 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} Sterling Crest Capital. All rights reserved.</p>
            <p>Demonstration environment · Simulated records only</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export { ArrowRight };
