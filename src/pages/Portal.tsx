import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, api } from '../lib/api';
import { Link, navigate } from '../lib/router';
import { useApp } from '../lib/store';
import type {
  Activity, CustomerProfile, DepositRequest, Investment, Notification, Plan, Ticket, Transaction, WithdrawalRequest,
} from '../lib/types';
import {
  Alert, Badge, Button, CurrencySelect, DemoBadge, EmptyState, Field, Input, Logo, Modal, Money, Panel, RateNote,
  Select, StatusBadge, Tabs, Textarea, btn, fmtDate, fmtDay,
} from '../components/kit';
import { RateNote as RateNoteBar } from '../components/kit';

interface Dashboard {
  profile: CustomerProfile;
  balanceUsdMinor: number;
  summary: {
    totalDepositedUsdMinor: number;
    totalWithdrawnUsdMinor: number;
    totalInvestedUsdMinor: number;
    activeInvestmentsCount: number;
    pendingRequestsCount: number;
    pendingUsdMinor: number;
    unreadNotifications: number;
  };
  investments: Investment[];
  transactions: Transaction[];
  depositRequests: DepositRequest[];
  withdrawalRequests: WithdrawalRequest[];
  notifications: Notification[];
  activity: Activity[];
}

const DEPOSIT_METHODS = ['Bank transfer', 'Card', 'Digital wallet'];
const WITHDRAW_METHODS = ['Bank transfer', 'Digital wallet'];
const TICKET_CATEGORIES: { value: string; label: string }[] = [
  { value: 'general', label: 'General enquiry' },
  { value: 'account', label: 'Account' },
  { value: 'investments', label: 'Investments' },
  { value: 'verification', label: 'Verification' },
  { value: 'technical', label: 'Technical' },
];

type TabId = 'overview' | 'investments' | 'deposits' | 'withdrawals' | 'transactions' | 'notifications' | 'activity' | 'support' | 'profile';

function StatCard({ label, value, hint, tone = 'navy' }: { label: string; value: React.ReactNode; hint?: string; tone?: 'navy' | 'gold' | 'emerald' | 'amber' }) {
  const ring =
    tone === 'gold' ? 'from-gold-500/20 to-gold-100/40 border-gold-300/60' :
    tone === 'emerald' ? 'from-emerald-500/15 to-emerald-50 border-emerald-200' :
    tone === 'amber' ? 'from-amber-500/15 to-amber-50 border-amber-200' :
    'from-navy-800/15 to-navy-50 border-navy-200';
  return (
    <div className={`rounded-2xl border bg-gradient-to-br p-5 ${ring}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-navy-600">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-semibold text-navy-900 sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function Row({ label, value, children }: { label: string; value?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-mist-200 py-2.5 last:border-0 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-navy-800">{value ?? children}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ Portal -- */
export function Portal() {
  const { user, setUser, refreshUser, currency, toast, formatMoney, toDisplayAmount } = useApp();
  const [tab, setTab] = useState<TabId>('overview');
  const [data, setData] = useState<Dashboard | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [d, p, s] = await Promise.all([
        api.get<Dashboard>('/customer/dashboard'),
        api.get<{ plans: Plan[] }>('/customer/plans'),
        api.get<{ tickets: Ticket[] }>('/customer/support'),
      ]);
      setData(d);
      setPlans(p.plans);
      setTickets(s.tickets);
      setError(null);
    } catch (err) {
      const ae = err as ApiError;
      if (ae.status === 401) {
        setUser(null);
        navigate('/login', { replace: true });
        return;
      }
      setError(ae.message);
    } finally {
      setLoading(false);
    }
  }, [setUser]);

  useEffect(() => {
    load();
  }, [load]);

  // Keep the profile / unread badge fresh after admin activity while the portal is open.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 20000);
    return () => window.clearInterval(id);
  }, [load]);

  async function logout() {
    try {
      await api.post('/auth/logout');
    } catch {
      /* ignore */
    }
    setUser(null);
    toast('You have been signed out securely.', 'info');
    navigate('/');
  }

  if (loading && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mist-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-navy-200 border-t-gold-500" />
          <p className="text-sm text-slate-500">Loading your portal…</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mist-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-luxe">
          <p className="font-display text-xl font-semibold text-navy-900">We could not load your portal</p>
          <p className="mt-2 text-sm text-slate-600">{error || 'Please try again.'}</p>
          <Button className="mt-4" onClick={() => { setLoading(true); load(); }}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const s = data.summary;
  const unread = data.notifications.filter((n) => !n.isRead).length || s.unreadNotifications;
  const pendingDeposits = data.depositRequests.filter((d) => d.status === 'pending');
  const pendingWithdrawals = data.withdrawalRequests.filter((w) => w.status === 'pending');

  return (
    <div className="min-h-screen bg-mist-50 text-navy-900">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-navy-900/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/portal" className="shrink-0">
            <Logo tone="light" compact />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden sm:inline-flex"><CurrencySelect tone="dark" /></span>
            <button
              onClick={() => setTab('notifications')}
              className="relative rounded-full border border-white/15 bg-white/5 p-2 text-white/85 transition hover:border-gold-300/60 hover:text-gold-200"
              aria-label="Notifications"
              title="Notifications"
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M18 8a6 6 0 10-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.7 21a2 2 0 01-3.4 0" />
              </svg>
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-navy-950">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>
            <span className="hidden rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/80 md:inline-flex">
              Client · {user?.fullName || data.profile.fullName}
            </span>
            <button onClick={logout} className={btn('outline', 'sm')}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-600">Client portal</p>
            <h1 className="mt-1 font-display text-3xl font-semibold text-navy-900 sm:text-4xl">
              Welcome, {data.profile.fullName.split(' ')[0]}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Account opened {fmtDay(data.profile.createdAt)} · {data.profile.country} · Individual demonstration portfolio
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data.profile.status !== 'active' && <StatusBadge status={data.profile.status} />}
            <DemoBadge />
            <span className="sm:hidden"><CurrencySelect /></span>
          </div>
        </div>

        {data.profile.status === 'suspended' && (
          <div className="mb-5">
            <Alert kind="warning">
              Your account is currently suspended. Portal actions are unavailable until it is reactivated. Please contact the client services desk.
            </Alert>
          </div>
        )}

        <div className="mb-5">
          <Tabs
            active={tab}
            onChange={(id) => setTab(id as TabId)}
            items={[
              { id: 'overview', label: 'Overview' },
              { id: 'investments', label: 'Investments', count: data.investments.filter((i) => i.status === 'pending').length },
              { id: 'deposits', label: 'Deposits', count: pendingDeposits.length },
              { id: 'withdrawals', label: 'Withdrawals', count: pendingWithdrawals.length },
              { id: 'transactions', label: 'Transactions' },
              { id: 'notifications', label: 'Notifications', count: unread },
              { id: 'activity', label: 'Activity' },
              { id: 'support', label: 'Support' },
              { id: 'profile', label: 'Profile & security' },
            ]}
          />
        </div>

        {tab === 'overview' && (
          <OverviewTab data={data} onGoto={(t) => setTab(t)} onReload={load} />
        )}
        {tab === 'investments' && (
          <InvestmentsTab plans={plans} investments={data.investments} balanceUsdMinor={data.balanceUsdMinor} currency={currency} formatMoney={formatMoney} onReload={load} toast={toast} toDisplayAmount={toDisplayAmount} />
        )}
        {tab === 'deposits' && (
          <DepositsTab requests={data.depositRequests} currency={currency} formatMoney={formatMoney} toDisplayAmount={toDisplayAmount} onReload={load} toast={toast} />
        )}
        {tab === 'withdrawals' && (
          <WithdrawalsTab requests={data.withdrawalRequests} balanceUsdMinor={data.balanceUsdMinor} currency={currency} formatMoney={formatMoney} toDisplayAmount={toDisplayAmount} onReload={load} toast={toast} />
        )}
        {tab === 'transactions' && <TransactionsTab transactions={data.transactions} formatMoney={formatMoney} />}
        {tab === 'notifications' && (
          <NotificationsTab notifications={data.notifications} onReload={load} refreshUser={refreshUser} toast={toast} />
        )}
        {tab === 'activity' && <ActivityTab activity={data.activity} />}
        {tab === 'support' && <SupportTab tickets={tickets} onReload={load} toast={toast} />}
        {tab === 'profile' && (
          <ProfileTab profile={data.profile} onReload={load} refreshUser={refreshUser} toast={toast} />
        )}
      </main>
    </div>
  );
}

/* ---------------------------------------------------------------- Overview -- */
function OverviewTab({ data, onGoto, onReload }: { data: Dashboard; onGoto: (t: TabId) => void; onReload: () => void }) {
  const s = data.summary;
  const latestTx = data.transactions.slice(0, 5);
  const latestNotes = data.notifications.slice(0, 4);
  const pending = data.investments.filter((i) => i.status === 'pending').length + data.depositRequests.filter((d) => d.status === 'pending').length + data.withdrawalRequests.filter((w) => w.status === 'pending').length;

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Available balance" value={<Money usdMinor={data.balanceUsdMinor} />} hint="Demonstration funds" tone="gold" />
          <StatCard label="Total deposited" value={<Money usdMinor={s.totalDepositedUsdMinor} />} hint="Approved demonstration deposits" tone="navy" />
          <StatCard label="Active investments" value={String(s.activeInvestmentsCount)} hint={<Money usdMinor={s.totalInvestedUsdMinor} /> as unknown as string} tone="emerald" />
          <StatCard label="Pending requests" value={String(pending)} hint={<Money usdMinor={s.pendingUsdMinor} /> as unknown as string} tone="amber" />
        </div>

        <Panel title="Active investment records" subtitle="Applications approved by the administrator appear here automatically" action={<Button size="sm" variant="outline" onClick={() => onGoto('investments')}>View all</Button>}>
          {data.investments.length === 0 ? (
            <EmptyState title="No investment records yet" hint="Explore the demonstration plans to submit your first application." />
          ) : (
            <ul className="divide-y divide-mist-200">
              {data.investments.slice(0, 4).map((inv) => (
                <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-navy-900">{inv.planName}</p>
                    <p className="text-xs text-slate-500">{inv.reference} · Applied {fmtDay(inv.createdAt)}{inv.maturityAt ? ` · Maturity ${fmtDay(inv.maturityAt)}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Money usdMinor={inv.amountUsdMinor} className="text-sm font-semibold text-navy-900" />
                    <StatusBadge status={inv.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recent transactions" subtitle="Pending, completed and declined demonstration records" action={<Button size="sm" variant="outline" onClick={() => onGoto('transactions')}>Transaction history</Button>}>
          {latestTx.length === 0 ? (
            <EmptyState title="No transactions yet" hint="Approved deposit, withdrawal and investment requests are recorded here." />
          ) : (
            <TxTable transactions={latestTx} compact />
          )}
        </Panel>
      </div>

      <div className="space-y-5">
        <Panel title="Account overview">
          <Row label="Client" value={data.profile.fullName} />
          <Row label="Email" value={<span className="break-all">{data.profile.email}</span>} />
          <Row label="Status"><StatusBadge status={data.profile.status} /></Row>
          <Row label="Total withdrawn" value={<Money usdMinor={s.totalWithdrawnUsdMinor} />} />
          <Row label="Pending requests" value={String(s.pendingRequestsCount ?? pending)} />
          <Row label="Base currency" value="USD (records) · display in selected currency" />
        </Panel>

        <Panel title="Quick actions">
          <div className="grid gap-2">
            <Button variant="navy" onClick={() => onGoto('investments')}>Submit investment application</Button>
            <Button variant="outline" onClick={() => onGoto('deposits')}>Record a demonstration deposit</Button>
            <Button variant="outline" onClick={() => onGoto('withdrawals')}>Request a demonstration withdrawal</Button>
            <Button variant="outline" onClick={() => onGoto('support')}>Contact client services</Button>
          </div>
        </Panel>

        <Panel title="Latest notifications" action={<Button size="sm" variant="outline" onClick={() => onGoto('notifications')}>All</Button>}>
          {latestNotes.length === 0 ? (
            <EmptyState title="No notifications yet" />
          ) : (
            <ul className="space-y-3">
              {latestNotes.map((n) => (
                <li key={n.id} className={`rounded-xl border px-3.5 py-3 ${n.isRead ? 'border-mist-200 bg-white' : 'border-gold-300/70 bg-gold-50/60'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-navy-900">{n.title}</p>
                    {!n.isRead && <Badge tone="gold">New</Badge>}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">{n.body}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">{fmtDate(n.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Currency check">
          <Row label="Balance (display currency)" value={<Money usdMinor={data.balanceUsdMinor} />} />
          <Row label="Total deposited (display currency)" value={<Money usdMinor={s.totalDepositedUsdMinor} />} />
          <RateNoteBar className="mt-3 text-slate-500" />
          <Button variant="ghost" size="sm" className="mt-2" onClick={onReload}>Refresh data</Button>
        </Panel>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ Transactions -- */
function TxTable({ transactions, compact = false }: { transactions: Transaction[]; compact?: boolean }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1 thin-scroll">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-mist-200 text-[11px] uppercase tracking-wider text-slate-500">
            <th className="py-2 pr-3 font-semibold">Reference</th>
            <th className="py-2 pr-3 font-semibold">Type</th>
            <th className="py-2 pr-3 font-semibold">Amount</th>
            <th className="py-2 pr-3 font-semibold">Status</th>
            {!compact && <th className="py-2 pr-3 font-semibold">Method</th>}
            <th className="py-2 font-semibold">Date</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t) => (
            <tr key={t.id} className="border-b border-mist-100 last:border-0">
              <td className="py-2.5 pr-3 font-mono text-xs text-navy-700">{t.reference}</td>
              <td className="py-2.5 pr-3 capitalize">{t.type}</td>
              <td className={`py-2.5 pr-3 font-semibold tabular-nums ${t.amountUsdMinor < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                <Money usdMinor={t.amountUsdMinor} />
              </td>
              <td className="py-2.5 pr-3"><StatusBadge status={t.status} /></td>
              {!compact && <td className="py-2.5 pr-3 text-xs text-slate-500">{t.method}{t.note ? ` · ${t.note}` : ''}</td>}
              <td className="py-2.5 text-xs text-slate-500">{fmtDay(t.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TransactionsTab({ transactions, formatMoney }: { transactions: Transaction[]; formatMoney: (m: number, c?: string) => string }) {
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const filtered = transactions.filter((t) => (type === 'all' || t.type === type) && (status === 'all' || t.status === status));
  return (
    <Panel
      title="Transaction history"
      subtitle="A complete record of demonstration deposits, investments, withdrawals and adjustments"
      action={
        <div className="flex flex-wrap gap-2">
          <Select value={type} onChange={(e) => setType(e.target.value)} className="!w-auto !py-1.5 !text-xs">
            <option value="all">All types</option>
            <option value="deposit">Deposits</option>
            <option value="withdrawal">Withdrawals</option>
            <option value="investment">Investments</option>
            <option value="adjustment">Adjustments</option>
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="!w-auto !py-1.5 !text-xs">
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="rejected">Rejected</option>
          </Select>
        </div>
      }
    >
      {filtered.length === 0 ? (
        <EmptyState title="No transactions match these filters" hint={`Displayed in ${formatMoney(0).replace(/[\d.,\s]/g, '') || 'your selected currency'}.`} />
      ) : (
        <TxTable transactions={filtered} />
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------- Investments -- */
function InvestmentsTab({
  plans, investments, balanceUsdMinor, currency, formatMoney, onReload, toast, toDisplayAmount,
}: {
  plans: Plan[];
  investments: Investment[];
  balanceUsdMinor: number;
  currency: string;
  formatMoney: (m: number, c?: string) => string;
  onReload: () => void;
  toast: (m: string, k?: 'success' | 'error' | 'info') => void;
  toDisplayAmount: (m: number) => number;
}) {
  const [open, setOpen] = useState(false);
  const [planId, setPlanId] = useState<number | ''>(plans[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = plans.find((p) => p.id === planId) || null;
  const minDisplay = selected ? toDisplayAmount(selected.minAmountUsdMinor) : 0;
  const maxDisplay = selected ? toDisplayAmount(selected.maxAmountUsdMinor) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ message: string }>('/customer/investments', {
        planId: selected.id,
        amount: Number(amount),
        currency,
        note: note.trim(),
      });
      toast(res.message);
      setOpen(false);
      setAmount('');
      setNote('');
      onReload();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Panel
        title="Your investment records"
        subtitle="Demonstration applications reviewed by the administrator"
        action={<Button onClick={() => { setError(null); setOpen(true); }} disabled={!plans.length}>New investment application</Button>}
      >
        {investments.length === 0 ? (
          <EmptyState title="No investment applications yet" hint="Choose a demonstration plan to submit an application for review." />
        ) : (
          <div className="space-y-3">
            {investments.map((inv) => (
              <div key={inv.id} className="rounded-xl border border-mist-200 bg-white px-4 py-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-semibold text-navy-900">{inv.planName}</p>
                    <p className="text-xs text-slate-500">{inv.reference} · Applied {fmtDay(inv.createdAt)} · {inv.durationDays} day term</p>
                  </div>
                  <div className="text-right">
                    <Money usdMinor={inv.amountUsdMinor} className="block font-display text-xl font-semibold text-navy-900" />
                    <StatusBadge status={inv.status} />
                  </div>
                </div>
                <div className="mt-3 grid gap-x-6 gap-y-1 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
                  <span>Approved: {fmtDay(inv.reviewedAt)}</span>
                  <span>Starts: {fmtDay(inv.startAt)}</span>
                  <span>Maturity: {fmtDay(inv.maturityAt)}</span>
                  <span>Reviewed by: {inv.reviewedBy || '—'}</span>
                </div>
                {inv.note && <p className="mt-2 text-xs text-slate-500">Your note: {inv.note}</p>}
                {inv.adminNote && (
                  <p className="mt-2 rounded-lg border border-navy-100 bg-navy-50 px-3 py-2 text-xs text-navy-700">Administrator note: {inv.adminNote}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Available demonstration plans" subtitle="Proposed plan structures — not approved financial products and no returns are promised">
        {plans.length === 0 ? (
          <EmptyState title="No active plans right now" hint="Please check back shortly." />
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {plans.map((p) => (
              <div key={p.id} className="rounded-xl border border-mist-200 bg-mist-50/60 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-700">{p.tier}</p>
                <h4 className="mt-0.5 font-display text-lg font-semibold text-navy-900">{p.name}</h4>
                <p className="mt-1 text-xs text-slate-600">{p.description}</p>
                <div className="mt-2 text-xs text-navy-700">
                  <p><span className="text-slate-500">Range:</span> {formatMoney(p.minAmountUsdMinor)} – {formatMoney(p.maxAmountUsdMinor)}</p>
                  <p><span className="text-slate-500">Duration:</span> {p.durationDays} days</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => { setPlanId(p.id); setError(null); setOpen(true); }}
                >
                  Apply
                </Button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Modal open={open} onClose={() => setOpen(false)} title="Investment application (demonstration)">
        <form className="space-y-4" onSubmit={submit}>
          {error && <Alert kind="error">{error}</Alert>}
          <Field label="Plan">
            <Select value={planId} onChange={(e) => setPlanId(Number(e.target.value))} required>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.durationDays} days)</option>
              ))}
            </Select>
          </Field>
          {selected && (
            <div className="rounded-xl border border-mist-200 bg-mist-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
              <p className="font-semibold text-navy-800">{selected.name}</p>
              <p className="mt-1">{selected.description}</p>
              <p className="mt-1.5 text-navy-700">
                Accepted range: {formatMoney(selected.minAmountUsdMinor)} – {formatMoney(selected.maxAmountUsdMinor)} ({currency})
              </p>
              <p className="mt-1"><span className="font-semibold text-navy-800">Risk information:</span> {selected.riskInfo}</p>
            </div>
          )}
          <Field label={`Amount (${currency})`} hint={selected ? `Enter between ${minDisplay.toFixed(2)} and ${maxDisplay.toFixed(2)} ${currency}.` : undefined}>
            <Input type="number" min="0" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 500" />
          </Field>
          <Field label="Note (optional)" hint="Tell us about the purpose of this demonstration application.">
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the review team" />
          </Field>
          <Alert kind="info">
            Demonstration application only. No funds are transferred or invested, and this platform does not promise any return. Your current demonstration balance is {formatMoney(balanceUsdMinor)}.
          </Alert>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={busy}>Submit application</Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ---------------------------------------------------------------- Deposits -- */
function DepositsTab({
  requests, currency, formatMoney, toDisplayAmount, onReload, toast,
}: {
  requests: DepositRequest[];
  currency: string;
  formatMoney: (m: number, c?: string) => string;
  toDisplayAmount: (m: number) => number;
  onReload: () => void;
  toast: (m: string, k?: 'success' | 'error' | 'info') => void;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState(DEPOSIT_METHODS[0]);
  const [externalReference, setExternalReference] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ message: string }>('/customer/deposits', {
        amount: Number(amount),
        currency,
        method,
        externalReference: externalReference.trim(),
        note: note.trim(),
      });
      toast(res.message);
      setOpen(false);
      setAmount('');
      setExternalReference('');
      setNote('');
      onReload();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Alert kind="info">
        <strong>Demonstration environment:</strong> deposit requests are reviewed manually by the administrator and only adjust a simulated balance. No payment is taken and no real money is accepted.
      </Alert>
      <Panel
        title="Deposit requests"
        subtitle="All demonstration funding requests and their decisions"
        action={<Button onClick={() => { setError(null); setOpen(true); }}>New deposit request</Button>}
      >
        {requests.length === 0 ? (
          <EmptyState title="No deposit requests yet" hint="Create a demonstration deposit request to see it appear here." />
        ) : (
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-mist-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Reference</th>
                  <th className="py-2 pr-3 font-semibold">Amount</th>
                  <th className="py-2 pr-3 font-semibold">Method</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Requested</th>
                  <th className="py-2 font-semibold">Administrator note</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((d) => (
                  <tr key={d.id} className="border-b border-mist-100 last:border-0 align-top">
                    <td className="py-2.5 pr-3 font-mono text-xs text-navy-700">{d.reference}</td>
                    <td className="py-2.5 pr-3 font-semibold tabular-nums text-navy-900"><Money usdMinor={d.amountUsdMinor} /></td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">
                      {d.method}
                      {d.externalReference ? <span className="block text-slate-400">Ref: {d.externalReference}</span> : null}
                    </td>
                    <td className="py-2.5 pr-3"><StatusBadge status={d.status} /></td>
                    <td className="py-2.5 pr-3 text-xs text-slate-500">{fmtDay(d.createdAt)}</td>
                    <td className="py-2.5 text-xs text-slate-600">{d.adminNote || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal open={open} onClose={() => setOpen(false)} title="Demonstration deposit request">
        <form className="space-y-4" onSubmit={submit}>
          {error && <Alert kind="error">{error}</Alert>}
          <Field label={`Amount (${currency})`}>
            <Input type="number" min="0.01" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 1000" />
          </Field>
          <Field label="Method">
            <Select value={method} onChange={(e) => setMethod(e.target.value)}>
              {DEPOSIT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          </Field>
          <Field label="External reference (optional)" hint="For demonstration purposes only — no payment is taken.">
            <Input value={externalReference} onChange={(e) => setExternalReference(e.target.value)} placeholder="e.g. DEMO-REF-001" />
          </Field>
          <Field label="Note (optional)">
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything the reviewer should know" />
          </Field>
          <p className="text-xs leading-relaxed text-slate-500">
            Amount shown: {formatMoney(Math.round((Number(amount) || 0) * 100 * (toDisplayAmount(100) / 100) || 0))}. No real payment is collected.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={busy}>Submit request</Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------- Withdrawals -- */
function WithdrawalsTab({
  requests, balanceUsdMinor, currency, formatMoney, toDisplayAmount, onReload, toast,
}: {
  requests: WithdrawalRequest[];
  balanceUsdMinor: number;
  currency: string;
  formatMoney: (m: number, c?: string) => string;
  toDisplayAmount: (m: number) => number;
  onReload: () => void;
  toast: (m: string, k?: 'success' | 'error' | 'info') => void;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState(WITHDRAW_METHODS[0]);
  const [destination, setDestination] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ message: string }>('/customer/withdrawals', {
        amount: Number(amount),
        currency,
        method,
        destination: destination.trim(),
        note: note.trim(),
      });
      toast(res.message);
      setOpen(false);
      setAmount('');
      setDestination('');
      setNote('');
      onReload();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Alert kind="warning">
        <strong>Demonstration environment:</strong> withdrawal requests are simulated and reviewed manually. No real payout is made. Approved requests reduce your simulated balance only.
      </Alert>
      <Panel
        title="Withdrawal requests"
        subtitle="Simulated payout requests and their decisions"
        action={<Button onClick={() => { setError(null); setOpen(true); }}>New withdrawal request</Button>}
      >
        {requests.length === 0 ? (
          <EmptyState title="No withdrawal requests yet" hint="Your demonstration balance is available to test the withdrawal workflow." />
        ) : (
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-mist-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Reference</th>
                  <th className="py-2 pr-3 font-semibold">Amount</th>
                  <th className="py-2 pr-3 font-semibold">Destination</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Requested</th>
                  <th className="py-2 font-semibold">Administrator note</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((w) => (
                  <tr key={w.id} className="border-b border-mist-100 last:border-0 align-top">
                    <td className="py-2.5 pr-3 font-mono text-xs text-navy-700">{w.reference}</td>
                    <td className="py-2.5 pr-3 font-semibold tabular-nums text-navy-900"><Money usdMinor={w.amountUsdMinor} /></td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">{w.method} · {w.destination}</td>
                    <td className="py-2.5 pr-3"><StatusBadge status={w.status} /></td>
                    <td className="py-2.5 pr-3 text-xs text-slate-500">{fmtDay(w.createdAt)}</td>
                    <td className="py-2.5 text-xs text-slate-600">{w.adminNote || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal open={open} onClose={() => setOpen(false)} title="Demonstration withdrawal request">
        <form className="space-y-4" onSubmit={submit}>
          {error && <Alert kind="error">{error}</Alert>}
          <div className="rounded-xl border border-gold-300 bg-gold-50 px-4 py-3 text-sm text-gold-800">
            Available demonstration balance: <strong>{formatMoney(balanceUsdMinor)}</strong>
          </div>
          <Field label={`Amount (${currency})`}>
            <Input type="number" min="0.01" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 250" />
          </Field>
          <Field label="Method">
            <Select value={method} onChange={(e) => setMethod(e.target.value)}>
              {WITHDRAW_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          </Field>
          <Field label="Destination" hint="Simulated payout destination (e.g. masked account or wallet reference). Do not enter full bank credentials.">
            <Input required value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="e.g. Demo account •••• 4821" />
          </Field>
          <Field label="Note (optional)">
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note" />
          </Field>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={busy}>Submit request</Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ----------------------------------------------------------- Notifications -- */
function NotificationsTab({
  notifications, onReload, refreshUser, toast,
}: {
  notifications: Notification[];
  onReload: () => void;
  refreshUser: () => Promise<void>;
  toast: (m: string, k?: 'success' | 'error' | 'info') => void;
}) {
  const [busy, setBusy] = useState(false);
  const unread = notifications.filter((n) => !n.isRead);

  async function markAll() {
    setBusy(true);
    try {
      const res = await api.post<{ message: string }>('/customer/notifications/read-all');
      toast(res.message, 'info');
      await Promise.all([onReload(), refreshUser()]);
    } catch (err) {
      toast((err as ApiError).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function markOne(id: number) {
    try {
      await api.post(`/customer/notifications/${id}/read`);
      await Promise.all([onReload(), refreshUser()]);
    } catch (err) {
      toast((err as ApiError).message, 'error');
    }
  }

  return (
    <Panel
      title="Notifications"
      subtitle="Administrator messages, announcements and transaction decisions"
      action={
        <Button size="sm" variant="outline" loading={busy} disabled={unread.length === 0} onClick={markAll}>
          Mark all as read
        </Button>
      }
    >
      {notifications.length === 0 ? (
        <EmptyState title="No notifications yet" hint="Updates about your account and requests will appear here." />
      ) : (
        <ul className="space-y-3">
          {notifications.map((n) => (
            <li key={n.id} className={`rounded-xl border px-4 py-3.5 ${n.isRead ? 'border-mist-200 bg-white' : 'border-gold-300/70 bg-gold-50/60'}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-navy-900">{n.title}</p>
                  <p className="mt-0.5 text-[11px] uppercase tracking-wider text-slate-400">{n.category} · {fmtDate(n.createdAt)}</p>
                </div>
                {!n.isRead ? (
                  <Button size="sm" variant="outline" onClick={() => markOne(n.id)}>Mark as read</Button>
                ) : (
                  <Badge tone="slate">Read</Badge>
                )}
              </div>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{n.body}</p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ---------------------------------------------------------------- Activity -- */
function ActivityTab({ activity }: { activity: Activity[] }) {
  return (
    <Panel title="Account activity" subtitle="Audit trail of actions on your account and by the client services desk">
      {activity.length === 0 ? (
        <EmptyState title="No account activity yet" />
      ) : (
        <ol className="relative space-y-4 border-l border-mist-300 pl-5">
          {activity.map((a) => (
            <li key={a.id} className="relative">
              <span className="absolute -left-[27px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-gold-500 ring-1 ring-gold-300" />
              <p className="text-sm font-semibold text-navy-900">{a.action}</p>
              {a.detail && <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{a.detail}</p>}
              <p className="mt-1 text-[11px] text-slate-400">
                {fmtDate(a.createdAt)} · {a.actorRole === 'admin' ? 'Client services' : a.actorRole === 'system' ? 'System' : 'You'}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

/* ----------------------------------------------------------------- Support -- */
function SupportTab({ tickets, onReload, toast }: { tickets: Ticket[]; onReload: () => void; toast: (m: string, k?: 'success' | 'error' | 'info') => void }) {
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('general');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [replyBusy, setReplyBusy] = useState<number | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ message: string }>('/customer/support', { subject: subject.trim(), category, message: message.trim() });
      toast(res.message);
      setSubject('');
      setMessage('');
      setCategory('general');
      onReload();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  async function reply(ticketId: number) {
    const body = (replies[ticketId] || '').trim();
    if (!body) return;
    setReplyBusy(ticketId);
    try {
      const res = await api.post<{ message: string }>(`/customer/support/${ticketId}/messages`, { message: body });
      toast(res.message);
      setReplies((r) => ({ ...r, [ticketId]: '' }));
      onReload();
    } catch (err) {
      toast((err as ApiError).message, 'error');
    } finally {
      setReplyBusy(null);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Panel title="Open a support request" subtitle="The client services desk replies in your portal" className="lg:col-span-2">
        <form className="space-y-4" onSubmit={create}>
          {error && <Alert kind="error">{error}</Alert>}
          <Field label="Subject">
            <Input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Brief summary of your request" />
          </Field>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {TICKET_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </Field>
          <Field label="Message" hint="At least 10 characters.">
            <Textarea rows={5} required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe how we can help" />
          </Field>
          <Button type="submit" loading={busy}>Send request</Button>
        </form>
      </Panel>

      <div className="space-y-4 lg:col-span-3">
        <Panel title="Support request history" subtitle={`${tickets.length} request${tickets.length === 1 ? '' : 's'}`}>
          {tickets.length === 0 ? (
            <EmptyState title="No support requests yet" hint="Submit a request and our responses will appear here." />
          ) : (
            <div className="space-y-4">
              {tickets.map((t) => (
                <div key={t.id} className="rounded-xl border border-mist-200 bg-white">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-mist-200 px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-navy-900">{t.subject}</p>
                      <p className="text-[11px] text-slate-500">{t.reference} · {t.category} · Updated {fmtDay(t.updatedAt)}</p>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>
                  <ul className="space-y-3 px-4 py-3">
                    {t.messages.map((m) => (
                      <li key={m.id} className={`rounded-xl px-3.5 py-2.5 text-sm ${m.senderRole === 'admin' ? 'bg-navy-50 text-navy-800' : 'bg-mist-50 text-slate-700'}`}>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          {m.senderRole === 'admin' ? `${m.senderName} · Client Services` : 'You'} · {fmtDate(m.createdAt)}
                        </p>
                        <p className="mt-1 whitespace-pre-line leading-relaxed">{m.body}</p>
                      </li>
                    ))}
                  </ul>
                  {t.status !== 'closed' ? (
                    <div className="border-t border-mist-200 px-4 py-3">
                      <Textarea
                        rows={2}
                        value={replies[t.id] || ''}
                        onChange={(e) => setReplies((r) => ({ ...r, [t.id]: e.target.value }))}
                        placeholder="Add a reply…"
                      />
                      <Button
                        size="sm"
                        className="mt-2"
                        loading={replyBusy === t.id}
                        disabled={!(replies[t.id] || '').trim()}
                        onClick={() => reply(t.id)}
                      >
                        Send reply
                      </Button>
                    </div>
                  ) : (
                    <p className="border-t border-mist-200 px-4 py-2.5 text-xs text-slate-500">This request is closed. Open a new request if you need further assistance.</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- Profile -- */
function ProfileTab({
  profile, onReload, refreshUser, toast,
}: {
  profile: CustomerProfile;
  onReload: () => void;
  refreshUser: () => Promise<void>;
  toast: (m: string, k?: 'success' | 'error' | 'info') => void;
}) {
  const { currencies, setCurrency } = useApp();
  const [form, setForm] = useState({
    fullName: profile.fullName,
    phone: profile.phone,
    country: profile.country,
    displayCurrency: profile.displayCurrency || 'USD',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.patch<{ message: string }>('/customer/profile', form);
      toast(res.message || 'Profile updated.');
      setCurrency(form.displayCurrency);
      await Promise.all([onReload(), refreshUser()]);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwBusy(true);
    setPwError(null);
    try {
      const res = await api.post<{ message: string }>('/auth/change-password', pw);
      toast(res.message);
      setPw({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwError((err as ApiError).message);
    } finally {
      setPwBusy(false);
    }
  }

  const initial = useMemo(() => profile.fullName.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase(), [profile.fullName]);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Personal details" subtitle="Your registered information and display preference">
        <form className="space-y-4" onSubmit={save}>
          {error && <Alert kind="error">{error}</Alert>}
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-800 font-display text-lg font-semibold text-gold-300">{initial || 'S'}</span>
            <div>
              <p className="text-sm font-semibold text-navy-900">{profile.email}</p>
              <p className="text-xs text-slate-500">Email address cannot be changed in this demonstration.</p>
            </div>
          </div>
          <Field label="Full name">
            <Input required value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} />
          </Field>
          <Field label="Phone number">
            <Input required value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          </Field>
          <Field label="Country">
            <Input required value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))} />
          </Field>
          <Field label="Preferred display currency" hint="Records are stored in USD equivalent; figures are converted for display.">
            <Select value={form.displayCurrency} onChange={(e) => setForm((f) => ({ ...f, displayCurrency: e.target.value }))}>
              {currencies.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
            </Select>
          </Field>
          <Button type="submit" loading={busy}>Save changes</Button>
          <RateNote className="text-slate-500" />
        </form>
      </Panel>

      <div className="space-y-5">
        <Panel title="Security" subtitle="Change your password. Other sessions will be signed out.">
          <form className="space-y-4" onSubmit={changePassword}>
            {pwError && <Alert kind="error">{pwError}</Alert>}
            <Field label="Current password">
              <Input type="password" autoComplete="current-password" required value={pw.currentPassword} onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))} />
            </Field>
            <Field label="New password" hint="At least 8 characters, including letters and numbers.">
              <Input type="password" autoComplete="new-password" required value={pw.newPassword} onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))} />
            </Field>
            <Field label="Confirm new password">
              <Input type="password" autoComplete="new-password" required value={pw.confirmPassword} onChange={(e) => setPw((p) => ({ ...p, confirmPassword: e.target.value }))} />
            </Field>
            <Button type="submit" variant="navy" loading={pwBusy}>Update password</Button>
          </form>
        </Panel>

        <Panel title="Account record">
          <Row label="Client reference" value={`SCC-C-${String(profile.id).padStart(5, '0')}`} />
          <Row label="Account status"><StatusBadge status={profile.status} /></Row>
          <Row label="Email verified" value={profile.emailVerified ? 'Yes' : 'No'} />
          <Row label="Opened" value={fmtDay(profile.createdAt)} />
          <Row label="Last updated" value={fmtDate(profile.updatedAt)} />
          <Row label="Environment" value={<Badge tone="gold">Demonstration</Badge>} />
        </Panel>
      </div>
    </div>
  );
}

export { RateNote };
