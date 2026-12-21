import { useEffect, type ReactNode } from 'react';
import { AppProvider, useApp } from './lib/store';
import { Link, navigate, useRoute } from './lib/router';
import { PublicLayout } from './components/PublicLayout';
import { btn } from './components/kit';
import { Spinner } from './components/ui';
import { Home } from './pages/Home';
import {
  About, AnnouncementsPage, ContactPage, FAQPage, HowItWorks, Plans, SupportPage, WhyChooseUs,
} from './pages/PublicPages';
import {
  ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage, VerifyEmailPage,
} from './pages/AuthPages';
import { Portal } from './pages/Portal';
import { Admin } from './pages/Admin';

const PUBLIC_ROUTES: Record<string, () => ReactNode> = {
  '/': Home,
  '/about': About,
  '/plans': Plans,
  '/how-it-works': HowItWorks,
  '/why-choose-us': WhyChooseUs,
  '/faq': FAQPage,
  '/support': SupportPage,
  '/contact': ContactPage,
  '/announcements': AnnouncementsPage,
};

function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[120] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => dismissToast(t.id)}
          className={`pointer-events-auto max-w-md rounded-2xl px-4 py-3 text-left text-sm shadow-luxe ring-1 backdrop-blur transition ${
            t.kind === 'error'
              ? 'bg-rose-50 text-rose-900 ring-rose-200'
              : t.kind === 'success'
                ? 'bg-navy-800 text-white ring-gold-400/40'
                : 'bg-white text-navy-800 ring-navy-100'
          }`}
        >
          {t.message}
        </button>
      ))}
    </div>
  );
}

function Splash() {
  const { demoMode } = useApp();
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-navy-900 text-white">
      <div className="hero-backdrop" aria-hidden="true" />
      <div className="relative z-10 flex flex-col items-center gap-4 text-center">
        <span className="font-display text-2xl font-semibold tracking-[0.18em] text-white">STERLING CREST CAPITAL</span>
        <Spinner className="h-6 w-6 text-gold-300" />
        <span className="text-xs uppercase tracking-[0.2em] text-gold-200/80">{demoMode ? 'Demonstration platform' : 'Secure portal'}</span>
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <section className="relative overflow-hidden bg-navy-900 py-28 text-white">
      <div className="hero-backdrop" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-3xl px-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-300">Page not found</p>
        <h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">This page could not be found</h1>
        <p className="mt-4 text-sm leading-relaxed text-navy-100">
          The address may have changed, or the page is no longer available. Return to the homepage or open your secure portal.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className={btn('gold', 'lg')}>Return to homepage</Link>
          <Link to="/support" className={btn('outlineLight', 'lg')}>Contact support</Link>
        </div>
      </div>
    </section>
  );
}

function Shell() {
  const route = useRoute();
  const { ready, user } = useApp();

  // Scroll to top on every route change.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route.path]);

  // Redirect signed-in users away from the login/register screens.
  useEffect(() => {
    if (!ready || !user) return;
    if (route.path === '/login' || route.path === '/register') {
      navigate(user.role === 'admin' ? '/admin' : '/portal', { replace: true });
    }
  }, [ready, user, route.path]);

  if (!ready) return <Splash />;

  const path = route.path;

  if (path === '/login') return <LoginPage />;
  if (path === '/register') return <RegisterPage />;
  if (path === '/verify-email') return <VerifyEmailPage />;
  if (path === '/forgot-password') return <ForgotPasswordPage />;
  if (path === '/reset-password') return <ResetPasswordPage />;
  if (path === '/portal' || path.startsWith('/portal/')) return <Portal />;
  if (path === '/admin' || path.startsWith('/admin/')) return <Admin />;

  const Page = PUBLIC_ROUTES[path];
  return <PublicLayout key={path}>{Page ? <Page /> : <NotFound />}</PublicLayout>;
}

export function App() {
  return (
    <AppProvider>
      <Shell />
      <Toasts />
    </AppProvider>
  );
}
