import { useEffect, useState, type ReactNode } from 'react';
import { ApiError, api } from '../lib/api';
import { Link, navigate, useRoute } from '../lib/router';
import { useApp } from '../lib/store';
import type { AuthUser } from '../lib/types';
import { ArrowRight } from '../components/PublicLayout';
import { Alert, Badge, Button, DemoBadge, Field, Input, Logo, btn } from '../components/kit';
import { Reveal } from '../components/ui';

/* ------------------------------------------------------------ Auth shell -- */
function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const { demoMode } = useApp();
  return (
    <div className="relative min-h-screen overflow-hidden bg-navy-900">
      <div className="hero-backdrop" aria-hidden="true" />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <Logo tone="light" />
          </Link>
          <Link to="/" className={btn('outlineLight', 'sm')}>
            Back to website
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center py-10">
          <Reveal className="w-full max-w-xl">
            <div className="rounded-3xl border border-white/10 bg-white/95 p-6 shadow-luxe backdrop-blur sm:p-9">
              <div className="mb-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold-600">{eyebrow}</span>
                  {demoMode && <DemoBadge label="Demonstration environment" />}
                </div>
                <h1 className="mt-2 font-display text-3xl font-semibold text-navy-900 sm:text-4xl">{title}</h1>
                {subtitle && <p className="mt-2 text-sm leading-relaxed text-slate-600">{subtitle}</p>}
              </div>
              {children}
            </div>
          </Reveal>
        </main>

        <footer className="pb-4 pt-6 text-center text-[11px] leading-relaxed text-white/45">
          <p>© Sterling Crest Capital · London, United Kingdom · Demonstration platform — no real deposits or withdrawals.</p>
        </footer>
      </div>
    </div>
  );
}

function DevLink({ link, note, label = 'Open secure link' }: { link: string; note?: string | null; label?: string }) {
  return (
    <div className="mt-4 rounded-xl border border-gold-300 bg-gold-50 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-gold-700">Email delivery not connected</p>
      <p className="mt-1 text-sm text-gold-800">
        {note || 'In this demonstration environment the email is not sent. Use the secure link below instead.'}
      </p>
      <a
        href={link}
        className="mt-2 inline-flex max-w-full items-center gap-2 break-all rounded-lg bg-white px-3 py-2 text-xs font-semibold text-navy-800 underline decoration-gold-400 underline-offset-4 ring-1 ring-gold-300"
      >
        {label}
        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
      </a>
    </div>
  );
}

/* ------------------------------------------------------------------- Login -- */
export function LoginPage() {
  const { setUser, toast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | undefined>(undefined);
  const [resending, setResending] = useState(false);
  const [verification, setVerification] = useState<{ link: string | null; note?: string | null } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setCode(undefined);
    setVerification(null);
    try {
      const data = await api.post<{ user: AuthUser }>('/auth/login', { email: email.trim(), password });
      setUser(data.user);
      toast(`Welcome back, ${data.user.fullName.split(' ')[0]}.`);
      if (data.user.role === 'admin') navigate('/admin/overview');
      else navigate('/portal');
    } catch (err) {
      const ae = err as ApiError;
      setError(ae.message);
      setCode(ae.code);
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setResending(true);
    try {
      const data = await api.post<{ message: string; verification: { emailSent: boolean; link: string | null; note?: string | null } }>(
        '/auth/resend-verification',
        { email: email.trim() },
      );
      toast(data.message, 'info');
      if (data.verification?.link) setVerification(data.verification);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell eyebrow="Client portal" title="Sign in to your account" subtitle="Access your individual demonstration portfolio, transaction records and secure messages.">
      <form className="space-y-4" onSubmit={submit} noValidate>
        {error && (
          <Alert kind="error">
            {error}
            {code === 'unverified' && (
              <div className="mt-2">
                <Button type="button" size="sm" variant="outline" loading={resending} onClick={resend}>
                  Resend verification link
                </Button>
              </div>
            )}
          </Alert>
        )}
        {verification?.link && <DevLink link={verification.link} note={verification.note} label="Verify my email address" />}

        <Field label="Email address">
          <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        <Field label="Password">
          <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" />
        </Field>
        <div className="flex items-center justify-between gap-3 pt-1">
          <Link to="/forgot-password" className="text-xs font-semibold text-gold-700 underline-offset-4 hover:underline">
            Forgot your password?
          </Link>
        </div>
        <Button type="submit" loading={loading} size="lg" className="w-full">
          Sign in securely
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        New to Sterling Crest Capital?{' '}
        <Link to="/register" className="font-semibold text-navy-800 underline decoration-gold-400 underline-offset-4 hover:text-gold-700">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

/* ---------------------------------------------------------------- Register -- */
const COUNTRIES = [
  'United Kingdom', 'United States', 'Canada', 'Australia', 'Germany', 'France', 'Ireland', 'Switzerland',
  'Netherlands', 'Spain', 'Italy', 'United Arab Emirates', 'Saudi Arabia', 'Nigeria', 'Ghana', 'Kenya',
  'South Africa', 'Turkey', 'India', 'Singapore', 'Hong Kong', 'Other',
];

export function RegisterPage() {
  const { setUser, toast } = useApp();
  const [form, setForm] = useState({
    fullName: '', email: '', phone: '', country: '', password: '', passwordConfirm: '',
  });
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ email: string; verification: { link: string | null; token?: string | null; note?: string | null } } | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!agree) {
      setError('Please confirm you understand this is a demonstration platform.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<{
        message: string;
        email: string;
        verification: { required: boolean; emailSent: boolean; link: string | null; token?: string | null; note?: string | null };
      }>('/auth/register', form);
      setDone({ email: data.email, verification: data.verification });
      toast('Account created. Verify your email address to activate the portal.');
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <AuthShell eyebrow="Registration received" title="Verify your email address" subtitle={`We have issued a verification link for ${done.email}. Verification activates your client portal.`}>
        {done.verification.link ? (
          <DevLink link={done.verification.link} note={done.verification.note} label="Verify my email address" />
        ) : (
          <Alert kind="info">Please check your inbox and follow the verification link to activate your account.</Alert>
        )}
        {done.verification.token && !done.verification.link && (
          <Alert kind="warning">
            Verification token: <code className="break-all font-mono text-xs">{done.verification.token}</code>
          </Alert>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/verify-email" className={btn('navy')}>
            Enter a verification token
          </Link>
          <Link to="/login" className={btn('outline')}>
            Go to sign in
          </Link>
        </div>
        <p className="mt-5 text-xs leading-relaxed text-slate-500">
          Email delivery is not connected in this demonstration environment, so the verification link is shown here instead of being sent.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell eyebrow="Open your portal" title="Create your account" subtitle="Register to explore the demonstration client portal. No real funds are accepted.">
      <form className="space-y-4" onSubmit={submit} noValidate>
        {error && <Alert kind="error">{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" className="sm:col-span-2">
            <Input autoComplete="name" required value={form.fullName} onChange={set('fullName')} placeholder="e.g. Alex Morgan" />
          </Field>
          <Field label="Email address">
            <Input type="email" autoComplete="email" required value={form.email} onChange={set('email')} placeholder="you@example.com" />
          </Field>
          <Field label="Phone number">
            <Input type="tel" autoComplete="tel" required value={form.phone} onChange={set('phone')} placeholder="+44 20 7946 0000" />
          </Field>
          <Field label="Country" className="sm:col-span-2">
            <select
              required
              value={form.country}
              onChange={set('country')}
              className="w-full rounded-xl border border-mist-300 bg-white px-4 py-2.5 text-sm text-navy-800 outline-none transition focus:border-gold-400 focus:ring-4 focus:ring-gold-400/15"
            >
              <option value="">Select your country of residence</option>
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Password" hint="At least 8 characters, including letters and numbers.">
            <Input type="password" autoComplete="new-password" required value={form.password} onChange={set('password')} placeholder="Create a password" />
          </Field>
          <Field label="Confirm password">
            <Input type="password" autoComplete="new-password" required value={form.passwordConfirm} onChange={set('passwordConfirm')} placeholder="Repeat your password" />
          </Field>
        </div>
        <label className="flex items-start gap-3 rounded-xl border border-mist-200 bg-mist-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-gold-500" />
          <span>
            I understand that Sterling Crest Capital is operating a demonstration platform. Simulated balances are not real money, no deposits are accepted and no withdrawals are processed.
          </span>
        </label>
        <Button type="submit" loading={loading} size="lg" className="w-full">
          Create account
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-navy-800 underline decoration-gold-400 underline-offset-4 hover:text-gold-700">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

/* ------------------------------------------------------------ Verify email -- */
export function VerifyEmailPage() {
  const route = useRoute();
  const { setUser, toast } = useApp();
  const tokenFromUrl = route.query.get('token') || '';
  const [token, setToken] = useState(tokenFromUrl);
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (tokenFromUrl) setToken(tokenFromUrl);
  }, [tokenFromUrl]);

  async function verify(e?: React.FormEvent) {
    e?.preventDefault();
    if (!token.trim()) {
      setState('error');
      setMessage('A verification token is required.');
      return;
    }
    setState('working');
    setMessage(null);
    try {
      const data = await api.post<{ message: string; user: AuthUser | null }>('/auth/verify-email', { token: token.trim() });
      if (data.user) {
        setUser(data.user);
        toast('Email verified. Welcome to your portal.');
        navigate('/portal');
      } else {
        setState('done');
        setMessage(data.message);
      }
    } catch (err) {
      setState('error');
      setMessage((err as ApiError).message);
    }
  }

  useEffect(() => {
    if (tokenFromUrl) verify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AuthShell eyebrow="Email verification" title="Activate your account" subtitle="Verification confirms your email address and activates access to the demonstration client portal.">
      <form className="space-y-4" onSubmit={verify}>
        {state === 'error' && <Alert kind="error">{message}</Alert>}
        {state === 'done' && <Alert kind="success">{message}</Alert>}
        <Field label="Verification token" hint="Paste the token from your verification link.">
          <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Verification token" />
        </Field>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={state === 'working'} size="lg">
            Verify email address
          </Button>
          <Link to="/login" className={btn('outline', 'lg')}>
            Back to sign in
          </Link>
        </div>
      </form>
      {state === 'done' && !useAppUser() && (
        <p className="mt-4 text-xs text-slate-500">You can now sign in with your registered credentials.</p>
      )}
    </AuthShell>
  );
}

function useAppUser() {
  const { user } = useApp();
  return user;
}

/* ----------------------------------------------------------- Forgot / reset -- */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; reset: { link: string | null; token: string | null; note?: string | null } } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<{ message: string; reset: { emailSent: boolean; link: string | null; token: string | null; note?: string | null } }>(
        '/auth/forgot-password',
        { email: email.trim() },
      );
      setResult(data);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell eyebrow="Account recovery" title="Forgot your password?" subtitle="Enter your registered email address and we will issue password reset instructions.">
      {!result ? (
        <form className="space-y-4" onSubmit={submit} noValidate>
          {error && <Alert kind="error">{error}</Alert>}
          <Field label="Email address">
            <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </Field>
          <Button type="submit" loading={loading} size="lg" className="w-full">
            Send reset instructions
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <Alert kind="success">{result.message}</Alert>
          {result.reset?.link ? (
            <DevLink link={result.reset.link} note={result.reset.note} label="Reset my password" />
          ) : (
            <p className="text-sm leading-relaxed text-slate-600">
              If you do not receive an email shortly, check your spam folder or contact the support desk.
            </p>
          )}
          {result.reset?.token && !result.reset.link && (
            <Alert kind="warning">
              Reset token: <code className="break-all font-mono text-xs">{result.reset.token}</code>
            </Alert>
          )}
        </div>
      )}
      <p className="mt-6 text-center text-sm text-slate-600">
        Remembered it?{' '}
        <Link to="/login" className="font-semibold text-navy-800 underline decoration-gold-400 underline-offset-4 hover:text-gold-700">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const route = useRoute();
  const { setUser, toast } = useApp();
  const [token, setToken] = useState(route.query.get('token') || '');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<{ message: string; user: AuthUser | null }>('/auth/reset-password', {
        token: token.trim(),
        password,
        passwordConfirm,
      });
      if (data.user) setUser(data.user);
      setDone(true);
      toast('Password updated. You can now access your portal.');
      if (data.user) navigate('/portal');
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell eyebrow="Account recovery" title="Choose a new password" subtitle="Your reset link is single-use and expires 60 minutes after it was issued.">
      {done ? (
        <div className="space-y-4">
          <Alert kind="success">Password updated. You can now sign in with your new password.</Alert>
          <Link to="/login" className={btn('navy', 'lg')}>
            Sign in
          </Link>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={submit} noValidate>
          {error && <Alert kind="error">{error}</Alert>}
          {!route.query.get('token') && (
            <Field label="Reset token" hint="Paste the token from your password reset link.">
              <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Reset token" />
            </Field>
          )}
          <Field label="New password" hint="At least 8 characters, including letters and numbers.">
            <Input type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" />
          </Field>
          <Field label="Confirm new password">
            <Input type="password" autoComplete="new-password" required value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} placeholder="Repeat new password" />
          </Field>
          <Button type="submit" loading={loading} size="lg" className="w-full">
            Update password
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export { Badge };
