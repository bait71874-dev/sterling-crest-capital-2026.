import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, api } from '../lib/api';
import { navigate, Link } from '../lib/router';
import { useApp } from '../lib/store';
import type {
  Activity, CustomerProfile, DepositRequest, Investment, Notification, Plan, Ticket, Transaction, WithdrawalRequest,
} from '../lib/types';
import {
  Alert, Badge, Button, CurrencySelect, DemoBadge, EmptyState, Field, Input, Logo, Modal, Money, Panel, Select,
  StatusBadge, Tabs, Textarea, btn, fmtDate, fmtDay,
} from '../components/kit';
import { Spinner } from '../components/ui';

type AdminTab =
  | 'overview'
  | 'customers'
  | 'plans'
  | 'investments'
  | 'deposits'
  | 'withdrawals'
  | 'transactions'
  | 'announcements'
  | 'support'
  | 'audit';

interface OverviewCounts {
  customers: number;
  activeCustomers: number;
  suspendedCustomers: number;
  pendingVerification: number;
  pendingDeposits: number;
  pendingWithdrawals: number;
  pendingInvestments: number;
  activeInvestments: number;
  activePlans: number;
  totalPlans: number;
  openTickets: number;
  totalCustomerBalanceUsdMinor: number;
  totalDepositsUsdMinor: number;
  totalWithdrawalsUsdMinor: number;
}

interface OverviewData {
  counts: OverviewCounts;
  recentActivity: Activity[];
  recentAudit: { id: number; actorEmail: string | null; action: string; entityType: string | null; entityId: number | null; createdAt: string }[];
}

interface CustomerDetail {
  customer: CustomerProfile;
  transactions: Transaction[];
  investments: Investment[];
  depositRequests: DepositRequest[];
  withdrawalRequests: WithdrawalRequest[];
  notifications: Notification[];
  activity: Activity[];
  tickets: Ticket[];
  auditTrail: { id: number; actorEmail: string | null; action: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; createdAt: string }[];
}

function errMsg(e: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (e instanceof ApiError) return e.message;
  return fallback;
}

/* ================================================================ Shell -- */
export function Admin() {
  const { user, setUser, toast } = useApp();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [pending, setPending] = useState<{ deposits: number; withdrawals: number; investments: number }>({ deposits: 0, withdrawals: 0, investments: 0 });

  useEffect(() => {
    if (!user) navigate('/login', { replace: true });
    else if (user.role !== 'admin') navigate('/portal', { replace: true });
  }, [user]);

  const loadBadges = useCallback(async () => {
    try {
      const o = await api.get<OverviewData>('/admin/overview');
      setPending({ deposits: o.counts.pendingDeposits, withdrawals: o.counts.pendingWithdrawals, investments: o.counts.pendingInvestments });
    } catch {
      /* non-critical */
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') loadBadges();
  }, [user, loadBadges]);

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* ignore */
    }
    setUser(null);
    navigate('/', { replace: true });
    toast('You have been signed out.', 'info');
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-900 p-6 text-center text-white">
        <div>
          <Spinner className="mx-auto h-6 w-6 text-gold-300" />
          <p className="mt-3 text-sm text-navy-100">Checking administrator access…</p>
        </div>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'customers', label: 'Customers' },
    { id: 'plans', label: 'Plans' },
    { id: 'investments', label: 'Investments', count: pending.investments },
    { id: 'deposits', label: 'Deposits', count: pending.deposits },
    { id: 'withdrawals', label: 'Withdrawals', count: pending.withdrawals },
    { id: 'transactions', label: 'Transactions' },
    { id: 'announcements', label: 'Announcements' },
    { id: 'support', label: 'Support' },
    { id: 'audit', label: 'Audit log' },
  ];

  return (
    <div className="min-h-screen bg-mist-100 text-navy-800">
      <header className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label="Sterling Crest Capital home">
              <Logo tone="light" />
            </Link>
            <span className="hidden rounded-full border border-gold-300/30 bg-gold-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-200 sm:inline-flex">
              Administrator
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden sm:block">
              <CurrencySelect tone="dark" />
            </div>
            <span className="hidden rounded-full border border-white/15 px-3 py-1.5 text-xs text-navy-100 md:inline-flex">{user.email}</span>
            <Link to="/" className={btn('outlineLight', 'sm')}>Website</Link>
            <Button variant="outlineLight" size="sm" onClick={logout}>Sign out</Button>
          </div>
        </div>
        <div className="border-t border-white/10 bg-navy-950/60">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Tabs
              items={tabs.map((t) => ({ id: t.id, label: t.label, count: t.count || undefined }))}
              active={tab}
              onChange={(id) => setTab(id as AdminTab)}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-semibold text-navy-900">{tabs.find((t) => t.id === tab)?.label}</h1>
            <p className="mt-1 text-sm text-slate-500">Administrator control centre · changes propagate to customer dashboards automatically.</p>
          </div>
          <DemoBadge label="Demonstration environment — no real funds" />
        </div>

        {tab === 'overview' && <OverviewPanel onChanged={loadBadges} />}
        {tab === 'customers' && <CustomersPanel onChanged={loadBadges} />}
        {tab === 'plans' && <PlansPanel />}
        {tab === 'investments' && <InvestmentsPanel onChanged={loadBadges} />}
        {tab === 'deposits' && <DepositsPanel onChanged={loadBadges} />}
        {tab === 'withdrawals' && <WithdrawalsPanel onChanged={loadBadges} />}
        {tab === 'transactions' && <TransactionsPanel />}
        {tab === 'announcements' && <AnnouncementsPanel />}
        {tab === 'support' && <SupportPanel />}
        {tab === 'audit' && <AuditPanel />}
      </main>
    </div>
  );
}

/* ================================================================ Shared -- */
function useAsync<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<T>(path));
    } catch (e) {
      setError(errMsg(e, 'Unable to load data.'));
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, setData, loading, error, reload };
}

function Stat({ label, value, hint, tone = 'default' }: { label: string; value: React.ReactNode; hint?: string; tone?: 'default' | 'gold' | 'danger' }) {
  return (
    <div className={`rounded-2xl border bg-white p-4 shadow-sm ${
      tone === 'gold' ? 'border-gold-300' : tone === 'danger' ? 'border-rose-200' : 'border-navy-100'
    }`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-semibold text-navy-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-sm">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-navy-100 bg-navy-50/60 text-[11px] uppercase tracking-wider text-navy-600">
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-50">{children}</tbody>
      </table>
    </div>
  );
}

function LoadingRow({ cols, label = 'Loading…' }: { cols: number; label?: string }) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-8 text-center text-sm text-slate-500">
        <Spinner className="mx-auto h-5 w-5 text-navy-400" />
        <span className="mt-2 block">{label}</span>
      </td>
    </tr>
  );
}

/* ============================================================== Overview -- */
function OverviewPanel({ onChanged }: { onChanged: () => void }) {
  const { data, loading, error, reload } = useAsync<OverviewData>('/admin/overview');
  useEffect(() => {
    onChanged();
  }, [onChanged]);

  if (loading && !data) {
    return <div className="flex justify-center py-16"><Spinner className="h-6 w-6 text-navy-500" /></div>;
  }
  if (error || !data) return <Alert kind="error">{error || 'Unable to load overview.'}</Alert>;

  const c = data.counts;
  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => { reload(); onChanged(); }}>Refresh</Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Registered customers" value={c.customers} hint={`${c.activeCustomers} active · ${c.suspendedCustomers} suspended · ${c.pendingVerification} unverified`} />
        <Stat label="Active investments" value={c.activeInvestments} hint={`${c.pendingInvestments} pending application${c.pendingInvestments === 1 ? '' : 's'}`} />
        <Stat label="Pending deposit requests" value={c.pendingDeposits} tone={c.pendingDeposits ? 'gold' : 'default'} />
        <Stat label="Pending withdrawal requests" value={c.pendingWithdrawals} tone={c.pendingWithdrawals ? 'gold' : 'default'} />
        <Stat label="Plans" value={`${c.activePlans} / ${c.totalPlans}`} hint="Active / total investment plans" />
        <Stat label="Open support tickets" value={c.openTickets} />
        <Stat label="Completed deposits (demo)" value={<Money usdMinor={c.totalDepositsUsdMinor} />} />
        <Stat label="Completed withdrawals (demo)" value={<Money usdMinor={c.totalWithdrawalsUsdMinor} />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Recent customer activity" subtitle="Latest events recorded across all customer accounts.">
          {data.recentActivity.length === 0 ? (
            <EmptyState title="No activity yet" hint="Customer events will appear here." />
          ) : (
            <ul className="divide-y divide-navy-50">
              {data.recentActivity.map((a) => (
                <li key={a.id} className="py-2.5 text-sm">
                  <p className="font-medium text-navy-800">{a.action}</p>
                  {a.detail && <p className="text-xs text-slate-500">{a.detail}</p>}
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {a.customerName || 'System'} · {fmtDate(a.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recent administrator actions" subtitle="Audit trail of the latest back-office changes.">
          {data.recentAudit.length === 0 ? (
            <EmptyState title="No audit entries yet" />
          ) : (
            <ul className="divide-y divide-navy-50">
              {data.recentAudit.map((a) => (
                <li key={a.id} className="py-2.5 text-sm">
                  <p className="font-medium text-navy-800">{a.action}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{a.actorEmail || 'System'} · {a.entityType || '—'} {a.entityId ? `#${a.entityId}` : ''} · {fmtDate(a.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ============================================================= Customers -- */
function CustomersPanel({ onChanged }: { onChanged: () => void }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const path = useMemo(() => {
    const q = new URLSearchParams();
    if (search.trim()) q.set('search', search.trim());
    if (status) q.set('status', status);
    const s = q.toString();
    return `/admin/customers${s ? `?${s}` : ''}`;
  }, [search, status]);
  const { data, loading, error, reload } = useAsync<{ customers: CustomerProfile[] }>(path);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search customers" className="min-w-[240px] flex-1">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email, phone or country" />
        </Field>
        <Field label="Account status" className="w-52">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="pending_verification">Pending verification</option>
          </Select>
        </Field>
        <Button variant="outline" onClick={reload}>Refresh</Button>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <Table head={['Customer', 'Country', 'Status', 'Balance (demo)', 'Joined', '']}>
        {loading && !data ? (
          <LoadingRow cols={6} />
        ) : (data?.customers.length ?? 0) === 0 ? (
          <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">No customers match your filters.</td></tr>
        ) : (
          data!.customers.map((c) => (
            <tr key={c.id} className="hover:bg-navy-50/40">
              <td className="px-4 py-3">
                <p className="font-medium text-navy-900">{c.fullName}</p>
                <p className="text-xs text-slate-500">{c.email}</p>
                <p className="text-xs text-slate-400">{c.phone}</p>
              </td>
              <td className="px-4 py-3 text-slate-600">{c.country}</td>
              <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
              <td className="px-4 py-3"><Money usdMinor={c.balanceUsdMinor} /></td>
              <td className="px-4 py-3 text-xs text-slate-500">{fmtDay(c.createdAt)}</td>
              <td className="px-4 py-3 text-right">
                <Button variant="soft" size="sm" onClick={() => setSelectedId(c.id)}>View profile</Button>
              </td>
            </tr>
          ))
        )}
      </Table>

      {selectedId !== null && (
        <CustomerDetailModal
          customerId={selectedId}
          onClose={() => setSelectedId(null)}
          onChanged={() => { reload(); onChanged(); }}
        />
      )}
    </div>
  );
}

function CustomerDetailModal({ customerId, onClose, onChanged }: { customerId: number; onClose: () => void; onChanged: () => void }) {
  const { toast } = useApp();
  const { data, loading, error, reload } = useAsync<CustomerDetail>(`/admin/customers/${customerId}`);
  const [sub, setSub] = useState<'overview' | 'transactions' | 'investments' | 'requests' | 'activity' | 'audit'>('overview');
  const [reason, setReason] = useState('');
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [busy, setBusy] = useState(false);

  const after = () => {
    reload();
    onChanged();
  };

  const setAccountStatus = async (next: 'active' | 'suspended') => {
    setBusy(true);
    try {
      const r = await api.post<{ message: string }>(`/admin/customers/${customerId}/status`, { status: next, reason: reason.trim() });
      toast(r.message, 'success');
      setReason('');
      after();
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitAdjustment = async () => {
    const usd = Number(adjustAmount);
    if (!adjustAmount || Number.isNaN(usd) || usd === 0) {
      toast('Enter a non-zero adjustment amount in USD (negative values deduct).', 'error');
      return;
    }
    if (adjustReason.trim().length < 3) {
      toast('Enter a reason for the balance correction.', 'error');
      return;
    }
    setBusy(true);
    try {
      const r = await api.post<{ message: string }>(`/admin/customers/${customerId}/adjustments`, {
        amountUsdMinor: Math.round(usd * 100),
        reason: adjustReason.trim(),
      });
      toast(r.message, 'success');
      setAdjustAmount('');
      setAdjustReason('');
      after();
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const c = data?.customer;

  return (
    <Modal open onClose={onClose} title={c ? `${c.fullName} · ${c.email}` : 'Customer profile'} maxWidth="max-w-4xl">
      {loading && !data ? (
        <div className="flex justify-center py-10"><Spinner className="h-6 w-6 text-navy-500" /></div>
      ) : error || !data || !c ? (
        <Alert kind="error">{error || 'Unable to load customer profile.'}</Alert>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 rounded-2xl border border-navy-100 bg-navy-50/50 p-4 text-sm sm:grid-cols-2">
            <p><span className="text-slate-500">Status:</span> <StatusBadge status={c.status} /></p>
            <p><span className="text-slate-500">Balance (demo):</span> <Money usdMinor={c.balanceUsdMinor} className="font-semibold" /></p>
            <p><span className="text-slate-500">Phone:</span> {c.phone}</p>
            <p><span className="text-slate-500">Country:</span> {c.country}</p>
            <p><span className="text-slate-500">Email verified:</span> {c.emailVerified ? 'Yes' : 'No'}</p>
            <p><span className="text-slate-500">Registered:</span> {fmtDay(c.createdAt)}</p>
            <p><span className="text-slate-500">Display currency:</span> {c.displayCurrency}</p>
            <p><span className="text-slate-500">Record type:</span> {c.isDemo ? 'Demonstration record' : 'Standard record'}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-navy-100 p-4">
              <h4 className="text-sm font-semibold text-navy-900">Account activation</h4>
              <p className="mt-1 text-xs text-slate-500">
                {c.status === 'pending_verification'
                  ? 'This customer must verify their email address before the account can be activated.'
                  : c.status === 'active'
                    ? 'Account is active. Suspending blocks sign-in and customer actions.'
                    : 'Account is suspended. Activating restores portal access.'}
              </p>
              <div className="mt-3 space-y-2">
                <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (recorded in the audit trail)" />
                <div className="flex gap-2">
                  <Button size="sm" variant="navy" loading={busy} disabled={c.status === 'pending_verification' || c.status === 'active'} onClick={() => setAccountStatus('active')}>
                    Activate account
                  </Button>
                  <Button size="sm" variant="danger" loading={busy} disabled={c.status !== 'active'} onClick={() => setAccountStatus('suspended')}>
                    Suspend account
                  </Button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-navy-100 p-4">
              <h4 className="text-sm font-semibold text-navy-900">Balance correction</h4>
              <p className="mt-1 text-xs text-slate-500">Record a demonstration ledger correction. Positive adds, negative deducts. Fully audited.</p>
              <div className="mt-3 space-y-2">
                <Input type="number" step="0.01" value={adjustAmount} onChange={(e) => setAdjustAmount(e.target.value)} placeholder="Amount in USD (e.g. -50 or 250.00)" />
                <Input value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="Reason for correction (required)" />
                <Button size="sm" loading={busy} onClick={submitAdjustment}>Apply correction</Button>
              </div>
            </div>
          </div>

          <Tabs
            items={[
              { id: 'overview', label: 'Overview' },
              { id: 'transactions', label: 'Transactions', count: data.transactions.length },
              { id: 'investments', label: 'Investments', count: data.investments.length },
              { id: 'requests', label: 'Requests', count: data.depositRequests.length + data.withdrawalRequests.length },
              { id: 'activity', label: 'Activity', count: data.activity.length },
              { id: 'audit', label: 'Audit', count: data.auditTrail.length },
            ]}
            active={sub}
            onChange={(id) => setSub(id as typeof sub)}
          />

          {sub === 'overview' && (
            <div className="space-y-3 text-sm">
              <Table head={['Notifications', 'Date']}>
                {data.notifications.length === 0 ? (
                  <tr><td colSpan={2} className="px-4 py-6 text-center text-slate-500">No notifications sent yet.</td></tr>
                ) : data.notifications.slice(0, 10).map((n) => (
                  <tr key={n.id}>
                    <td className="px-4 py-2.5"><p className="font-medium text-navy-800">{n.title}</p><p className="text-xs text-slate-500">{n.body}</p></td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{fmtDay(n.createdAt)}</td>
                  </tr>
                ))}
              </Table>
              <Table head={['Support tickets', 'Status', 'Updated']}>
                {data.tickets.length === 0 ? (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-slate-500">No support tickets from this customer.</td></tr>
                ) : data.tickets.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-2.5"><p className="font-medium text-navy-800">{t.subject}</p><p className="text-xs text-slate-500">{t.reference} · {t.category}</p></td>
                    <td className="px-4 py-2.5"><StatusBadge status={t.status} /></td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{fmtDay(t.updatedAt)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          )}

          {sub === 'transactions' && (
            <Table head={['Reference', 'Type', 'Amount', 'Status', 'Date']}>
              {data.transactions.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No transactions recorded.</td></tr>
              ) : data.transactions.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-2.5 text-xs font-medium text-navy-800">{t.reference}</td>
                  <td className="px-4 py-2.5 capitalize">{t.type}</td>
                  <td className="px-4 py-2.5"><Money usdMinor={t.amountUsdMinor} /></td>
                  <td className="px-4 py-2.5"><StatusBadge status={t.status} /></td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{fmtDay(t.createdAt)}</td>
                </tr>
              ))}
            </Table>
          )}

          {sub === 'investments' && (
            <Table head={['Reference', 'Plan', 'Amount', 'Status', 'Created']}>
              {data.investments.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No investment applications.</td></tr>
              ) : data.investments.map((i) => (
                <tr key={i.id}>
                  <td className="px-4 py-2.5 text-xs font-medium text-navy-800">{i.reference}</td>
                  <td className="px-4 py-2.5">{i.planName}</td>
                  <td className="px-4 py-2.5"><Money usdMinor={i.amountUsdMinor} /></td>
                  <td className="px-4 py-2.5"><StatusBadge status={i.status} /></td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{fmtDay(i.createdAt)}</td>
                </tr>
              ))}
            </Table>
          )}

          {sub === 'requests' && (
            <div className="space-y-4">
              <Table head={['Deposit requests', 'Amount', 'Method', 'Status', 'Date']}>
                {data.depositRequests.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-5 text-center text-slate-500">No deposit requests.</td></tr>
                ) : data.depositRequests.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-2.5 text-xs font-medium text-navy-800">{d.reference}</td>
                    <td className="px-4 py-2.5"><Money usdMinor={d.amountUsdMinor} /></td>
                    <td className="px-4 py-2.5">{d.method}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={d.status} /></td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{fmtDay(d.createdAt)}</td>
                  </tr>
                ))}
              </Table>
              <Table head={['Withdrawal requests', 'Amount', 'Method', 'Status', 'Date']}>
                {data.withdrawalRequests.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-5 text-center text-slate-500">No withdrawal requests.</td></tr>
                ) : data.withdrawalRequests.map((w) => (
                  <tr key={w.id}>
                    <td className="px-4 py-2.5 text-xs font-medium text-navy-800">{w.reference}</td>
                    <td className="px-4 py-2.5"><Money usdMinor={w.amountUsdMinor} /></td>
                    <td className="px-4 py-2.5">{w.method}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={w.status} /></td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{fmtDay(w.createdAt)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          )}

          {sub === 'activity' && (
            <ul className="divide-y divide-navy-50 text-sm">
              {data.activity.length === 0 ? (
                <li className="py-6 text-center text-slate-500">No account activity recorded.</li>
              ) : data.activity.map((a) => (
                <li key={a.id} className="py-2.5">
                  <p className="font-medium text-navy-800">{a.action}</p>
                  {a.detail && <p className="text-xs text-slate-500">{a.detail}</p>}
                  <p className="mt-0.5 text-[11px] text-slate-400">{a.actorRole} · {fmtDate(a.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}

          {sub === 'audit' && (
            <ul className="space-y-2 text-sm">
              {data.auditTrail.length === 0 ? (
                <li className="py-6 text-center text-slate-500">No audit entries for this customer yet.</li>
              ) : data.auditTrail.map((a) => (
                <li key={a.id} className="rounded-xl border border-navy-100 bg-navy-50/40 p-3">
                  <p className="font-medium text-navy-800">{a.action}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{a.actorEmail || 'System'} · {fmtDate(a.createdAt)}</p>
                  {(a.before || a.after) && (
                    <pre className="mt-2 overflow-x-auto rounded-lg bg-white p-2 text-[11px] text-slate-600">{JSON.stringify({ before: a.before, after: a.after }, null, 0)}</pre>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ================================================================= Plans -- */
interface PlanForm {
  name: string;
  code: string;
  tier: string;
  minAmountUsd: string;
  maxAmountUsd: string;
  durationDays: string;
  description: string;
  benefits: string;
  riskInfo: string;
  status: 'active' | 'inactive';
  sortOrder: string;
}

const EMPTY_PLAN: PlanForm = {
  name: '', code: '', tier: '', minAmountUsd: '', maxAmountUsd: '', durationDays: '', description: '', benefits: '', riskInfo: '', status: 'active', sortOrder: '0',
};

function planToForm(p: Plan): PlanForm {
  return {
    name: p.name,
    code: p.code,
    tier: p.tier,
    minAmountUsd: String(p.minAmountUsdMinor / 100),
    maxAmountUsd: String(p.maxAmountUsdMinor / 100),
    durationDays: String(p.durationDays),
    description: p.description,
    benefits: p.benefits.join('\n'),
    riskInfo: p.riskInfo,
    status: p.status,
    sortOrder: String(p.sortOrder),
  };
}

function PlansPanel() {
  const { toast } = useApp();
  const { data, loading, error, reload } = useAsync<{ plans: Plan[] }>('/admin/plans');
  const [editing, setEditing] = useState<Plan | 'new' | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const toggleStatus = async (p: Plan) => {
    setBusyId(p.id);
    try {
      const next = p.status === 'active' ? 'inactive' : 'active';
      const r = await api.post<{ message: string }>(`/admin/plans/${p.id}/status`, { status: next });
      toast(r.message, 'success');
      reload();
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const plans = data?.plans ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Create, edit, activate and deactivate demonstration investment plans.</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={reload}>Refresh</Button>
          <Button size="sm" onClick={() => setEditing('new')}>New plan</Button>
        </div>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      {loading && !data ? (
        <div className="flex justify-center py-16"><Spinner className="h-6 w-6 text-navy-500" /></div>
      ) : plans.length === 0 ? (
        <EmptyState title="No investment plans" hint="Create your first plan to make it available to customers." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {plans.map((p) => (
            <div key={p.id} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-600">{p.tier} · {p.code}</p>
                  <h3 className="mt-0.5 font-display text-xl font-semibold text-navy-900">{p.name}</h3>
                </div>
                <StatusBadge status={p.status} />
              </div>
              <p className="mt-2 text-sm text-slate-600">{p.description}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl bg-navy-50/70 p-2.5"><p className="text-slate-500">Minimum</p><p className="mt-0.5 font-semibold text-navy-900"><Money usdMinor={p.minAmountUsdMinor} /></p></div>
                <div className="rounded-xl bg-navy-50/70 p-2.5"><p className="text-slate-500">Maximum</p><p className="mt-0.5 font-semibold text-navy-900"><Money usdMinor={p.maxAmountUsdMinor} /></p></div>
                <div className="rounded-xl bg-navy-50/70 p-2.5"><p className="text-slate-500">Duration</p><p className="mt-0.5 font-semibold text-navy-900">{p.durationDays} days</p></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="soft" size="sm" onClick={() => setEditing(p)}>Edit plan</Button>
                <Button variant={p.status === 'active' ? 'outline' : 'navy'} size="sm" loading={busyId === p.id} onClick={() => toggleStatus(p)}>
                  {p.status === 'active' ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing !== null && (
        <PlanEditor
          plan={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }}
        />
      )}
    </div>
  );
}

function PlanEditor({ plan, onClose, onSaved }: { plan: Plan | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useApp();
  const [form, setForm] = useState<PlanForm>(() => (plan ? planToForm(plan) : EMPTY_PLAN));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const set = <K extends keyof PlanForm>(k: K, v: PlanForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const payload = {
      name: form.name,
      code: form.code,
      tier: form.tier,
      minAmountUsd: form.minAmountUsd,
      maxAmountUsd: form.maxAmountUsd,
      durationDays: form.durationDays,
      description: form.description,
      benefits: form.benefits,
      riskInfo: form.riskInfo,
      status: form.status,
      sortOrder: form.sortOrder,
    };
    try {
      if (plan) await api.patch(`/admin/plans/${plan.id}`, payload);
      else await api.post('/admin/plans', payload);
      toast(plan ? 'Investment plan updated.' : 'Investment plan created.', 'success');
      onSaved();
    } catch (e2) {
      const m = errMsg(e2, 'Unable to save plan.');
      setErr(m);
      toast(m, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={plan ? `Edit plan · ${plan.name}` : 'New investment plan'} maxWidth="max-w-2xl">
      <form onSubmit={submit} className="space-y-4">
        {err && <Alert kind="error">{err}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Plan name"><Input value={form.name} onChange={(e) => set('name', e.target.value)} required placeholder="e.g. Minimum Plan" /></Field>
          <Field label="Plan code" hint="3–20 characters, letters, numbers or hyphens."><Input value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} required placeholder="e.g. MIN-01" /></Field>
        </div>
        <Field label="Tier label"><Input value={form.tier} onChange={(e) => set('tier', e.target.value)} required placeholder="e.g. Entry tier" /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Minimum (USD)"><Input type="number" min="1" step="0.01" value={form.minAmountUsd} onChange={(e) => set('minAmountUsd', e.target.value)} required /></Field>
          <Field label="Maximum (USD)"><Input type="number" min="1" step="0.01" value={form.maxAmountUsd} onChange={(e) => set('maxAmountUsd', e.target.value)} required /></Field>
          <Field label="Duration (days)"><Input type="number" min="1" step="1" value={form.durationDays} onChange={(e) => set('durationDays', e.target.value)} required /></Field>
        </div>
        <Field label="Description"><Textarea value={form.description} onChange={(e) => set('description', e.target.value)} required rows={3} /></Field>
        <Field label="Benefits" hint="One benefit per line (maximum 12)."><Textarea value={form.benefits} onChange={(e) => set('benefits', e.target.value)} rows={4} /></Field>
        <Field label="Risk information" hint="Clear explanation of the risks involved. Do not promise returns."><Textarea value={form.riskInfo} onChange={(e) => set('riskInfo', e.target.value)} required rows={3} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set('status', e.target.value as 'active' | 'inactive')}>
              <option value="active">Active — visible and available to customers</option>
              <option value="inactive">Inactive — hidden from customers</option>
            </Select>
          </Field>
          <Field label="Sort order"><Input type="number" min="0" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} /></Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>{plan ? 'Save changes' : 'Create plan'}</Button>
        </div>
      </form>
    </Modal>
  );
}

/* ==================================================== Decision modals -- */
function DecisionModal({
  title, summary, onClose, onDecide,
}: {
  title: string;
  summary: React.ReactNode;
  onClose: () => void;
  onDecide: (decision: 'approve' | 'reject', note: string) => Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);

  const act = async (decision: 'approve' | 'reject') => {
    setBusy(decision);
    try {
      await onDecide(decision, note.trim());
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal open onClose={onClose} title={title}>
      <div className="space-y-4">
        <div className="rounded-2xl border border-navy-100 bg-navy-50/50 p-4 text-sm">{summary}</div>
        <Field label="Reviewer note" hint="Optional note sent to the customer with the decision.">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={400} placeholder="Add a note for the customer record…" />
        </Field>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy !== null}>Cancel</Button>
          <Button variant="danger" loading={busy === 'reject'} disabled={busy !== null} onClick={() => act('reject')}>Reject request</Button>
          <Button variant="navy" loading={busy === 'approve'} disabled={busy !== null} onClick={() => act('approve')}>Approve request</Button>
        </div>
      </div>
    </Modal>
  );
}

/* ==================================================== Investments panel -- */
function InvestmentsPanel({ onChanged }: { onChanged: () => void }) {
  const { toast } = useApp();
  const [status, setStatus] = useState('pending');
  const { data, loading, error, reload } = useAsync<{ investments: Investment[] }>(`/admin/investments${status ? `?status=${status}` : ''}`);
  const [selected, setSelected] = useState<Investment | null>(null);

  const decide = async (decision: 'approve' | 'reject', note: string) => {
    if (!selected) return;
    try {
      const r = await api.post<{ message: string }>(`/admin/investments/${selected.id}/decision`, { decision, note });
      toast(r.message, 'success');
      setSelected(null);
      reload();
      onChanged();
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Application status" className="w-56">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="pending">Pending review</option>
            <option value="active">Active</option>
            <option value="rejected">Rejected</option>
            <option value="completed">Completed</option>
            <option value="">All applications</option>
          </Select>
        </Field>
        <Button variant="outline" onClick={reload}>Refresh</Button>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <Table head={['Reference', 'Customer', 'Plan', 'Amount', 'Status', 'Submitted', '']}>
        {loading && !data ? (
          <LoadingRow cols={7} />
        ) : (data?.investments.length ?? 0) === 0 ? (
          <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">No investment applications in this view.</td></tr>
        ) : data!.investments.map((i) => (
          <tr key={i.id} className="hover:bg-navy-50/40">
            <td className="px-4 py-3 text-xs font-medium text-navy-800">{i.reference}</td>
            <td className="px-4 py-3"><p className="font-medium text-navy-900">{i.customerName}</p><p className="text-xs text-slate-500">{i.customerEmail}</p></td>
            <td className="px-4 py-3">{i.planName}<p className="text-xs text-slate-500">{i.durationDays} days</p></td>
            <td className="px-4 py-3"><Money usdMinor={i.amountUsdMinor} /></td>
            <td className="px-4 py-3"><StatusBadge status={i.status} /></td>
            <td className="px-4 py-3 text-xs text-slate-500">{fmtDay(i.createdAt)}</td>
            <td className="px-4 py-3 text-right">
              {i.status === 'pending'
                ? <Button variant="soft" size="sm" onClick={() => setSelected(i)}>Review</Button>
                : <span className="text-xs text-slate-400">{i.adminNote || '—'}</span>}
            </td>
          </tr>
        ))}
      </Table>

      {selected && (
        <DecisionModal
          title={`Review application ${selected.reference}`}
          summary={
            <div className="space-y-1">
              <p><span className="text-slate-500">Customer:</span> {selected.customerName} ({selected.customerEmail})</p>
              <p><span className="text-slate-500">Plan:</span> {selected.planName} · {selected.durationDays} days</p>
              <p><span className="text-slate-500">Amount:</span> <Money usdMinor={selected.amountUsdMinor} className="font-semibold" /></p>
              {selected.note && <p><span className="text-slate-500">Customer note:</span> {selected.note}</p>}
              <p className="text-xs text-slate-500">Demonstration records only. Approving marks this as an active demonstration holding; no real funds are involved.</p>
            </div>
          }
          onClose={() => setSelected(null)}
          onDecide={decide}
        />
      )}
    </div>
  );
}

/* ======================================================= Deposits panel -- */
function DepositsPanel({ onChanged }: { onChanged: () => void }) {
  const { toast } = useApp();
  const [status, setStatus] = useState('pending');
  const { data, loading, error, reload } = useAsync<{ deposits: DepositRequest[] }>(`/admin/deposits${status ? `?status=${status}` : ''}`);
  const [selected, setSelected] = useState<DepositRequest | null>(null);

  const decide = async (decision: 'approve' | 'reject', note: string) => {
    if (!selected) return;
    try {
      const r = await api.post<{ message: string }>(`/admin/deposits/${selected.id}/decision`, { decision, note });
      toast(r.message, 'success');
      setSelected(null);
      reload();
      onChanged();
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Request status" className="w-56">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="pending">Pending review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All requests</option>
          </Select>
        </Field>
        <Button variant="outline" onClick={reload}>Refresh</Button>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <Table head={['Reference', 'Customer', 'Amount', 'Method', 'Status', 'Submitted', '']}>
        {loading && !data ? (
          <LoadingRow cols={7} />
        ) : (data?.deposits.length ?? 0) === 0 ? (
          <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">No deposit requests in this view.</td></tr>
        ) : data!.deposits.map((d) => (
          <tr key={d.id} className="hover:bg-navy-50/40">
            <td className="px-4 py-3 text-xs font-medium text-navy-800">{d.reference}</td>
            <td className="px-4 py-3"><p className="font-medium text-navy-900">{d.customerName}</p><p className="text-xs text-slate-500">{d.customerEmail}</p></td>
            <td className="px-4 py-3"><Money usdMinor={d.amountUsdMinor} /></td>
            <td className="px-4 py-3">{d.method}</td>
            <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
            <td className="px-4 py-3 text-xs text-slate-500">{fmtDay(d.createdAt)}</td>
            <td className="px-4 py-3 text-right">
              {d.status === 'pending'
                ? <Button variant="soft" size="sm" onClick={() => setSelected(d)}>Review</Button>
                : <span className="text-xs text-slate-400">{d.adminNote || '—'}</span>}
            </td>
          </tr>
        ))}
      </Table>

      {selected && (
        <DecisionModal
          title={`Review deposit request ${selected.reference}`}
          summary={
            <div className="space-y-1">
              <p><span className="text-slate-500">Customer:</span> {selected.customerName} ({selected.customerEmail})</p>
              <p><span className="text-slate-500">Amount:</span> <Money usdMinor={selected.amountUsdMinor} className="font-semibold" /></p>
              <p><span className="text-slate-500">Method:</span> {selected.method}{selected.externalReference ? ` · Ref: ${selected.externalReference}` : ''}</p>
              {selected.note && <p><span className="text-slate-500">Customer note:</span> {selected.note}</p>}
              <p className="text-xs text-slate-500">Demonstration request only — no real payment is taken. Approval credits the demonstration ledger and notifies the customer.</p>
            </div>
          }
          onClose={() => setSelected(null)}
          onDecide={decide}
        />
      )}
    </div>
  );
}

/* ==================================================== Withdrawals panel -- */
function WithdrawalsPanel({ onChanged }: { onChanged: () => void }) {
  const { toast } = useApp();
  const [status, setStatus] = useState('pending');
  const { data, loading, error } = useAsync<{ withdrawals: WithdrawalRequest[] }>(`/admin/withdrawals${status ? `?status=${status}` : ''}`);
  const { reload } = useAsync<{ withdrawals: WithdrawalRequest[] }>(`/admin/withdrawals${status ? `?status=${status}` : ''}`);
  const [selected, setSelected] = useState<WithdrawalRequest | null>(null);

  const decide = async (decision: 'approve' | 'reject', note: string) => {
    if (!selected) return;
    try {
      const r = await api.post<{ message: string }>(`/admin/withdrawals/${selected.id}/decision`, { decision, note });
      toast(r.message, 'success');
      setSelected(null);
      reload();
      onChanged();
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Request status" className="w-56">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="pending">Pending review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All requests</option>
          </Select>
        </Field>
        <Button variant="outline" onClick={reload}>Refresh</Button>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <Table head={['Reference', 'Customer', 'Amount', 'Method / destination', 'Status', 'Submitted', '']}>
        {loading && !data ? (
          <LoadingRow cols={7} />
        ) : (data?.withdrawals.length ?? 0) === 0 ? (
          <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">No withdrawal requests in this view.</td></tr>
        ) : data!.withdrawals.map((w) => (
          <tr key={w.id} className="hover:bg-navy-50/40">
            <td className="px-4 py-3 text-xs font-medium text-navy-800">{w.reference}</td>
            <td className="px-4 py-3"><p className="font-medium text-navy-900">{w.customerName}</p><p className="text-xs text-slate-500">{w.customerEmail}</p></td>
            <td className="px-4 py-3"><Money usdMinor={w.amountUsdMinor} /></td>
            <td className="px-4 py-3"><p>{w.method}</p><p className="text-xs text-slate-500">{w.destination}</p></td>
            <td className="px-4 py-3"><StatusBadge status={w.status} /></td>
            <td className="px-4 py-3 text-xs text-slate-500">{fmtDay(w.createdAt)}</td>
            <td className="px-4 py-3 text-right">
              {w.status === 'pending'
                ? <Button variant="soft" size="sm" onClick={() => setSelected(w)}>Review</Button>
                : <span className="text-xs text-slate-400">{w.adminNote || '—'}</span>}
            </td>
          </tr>
        ))}
      </Table>

      {selected && (
        <DecisionModal
          title={`Review withdrawal request ${selected.reference}`}
          summary={
            <div className="space-y-1">
              <p><span className="text-slate-500">Customer:</span> {selected.customerName} ({selected.customerEmail})</p>
              <p><span className="text-slate-500">Amount:</span> <Money usdMinor={selected.amountUsdMinor} className="font-semibold" /></p>
              <p><span className="text-slate-500">Method:</span> {selected.method}</p>
              <p><span className="text-slate-500">Destination:</span> {selected.destination}</p>
              {typeof selected.customerBalanceUsdMinor === 'number' && (
                <p><span className="text-slate-500">Available demonstration balance:</span> <Money usdMinor={selected.customerBalanceUsdMinor} /></p>
              )}
              {selected.note && <p><span className="text-slate-500">Customer note:</span> {selected.note}</p>}
              <p className="text-xs text-slate-500">Demonstration request only — no real funds are paid out. Approval debits the demonstration ledger and notifies the customer.</p>
            </div>
          }
          onClose={() => setSelected(null)}
          onDecide={decide}
        />
      )}
    </div>
  );
}

/* =================================================== Transactions panel -- */
function TransactionsPanel() {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const path = useMemo(() => {
    const q = new URLSearchParams();
    if (search.trim()) q.set('search', search.trim());
    if (type) q.set('type', type);
    if (status) q.set('status', status);
    const s = q.toString();
    return `/admin/transactions${s ? `?${s}` : ''}`;
  }, [search, type, status]);
  const { data, loading, error, reload } = useAsync<{ transactions: Transaction[] }>(path);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search transactions" className="min-w-[220px] flex-1">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Reference, customer or note" />
        </Field>
        <Field label="Type" className="w-44">
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            <option value="deposit">Deposit</option>
            <option value="withdrawal">Withdrawal</option>
            <option value="investment">Investment</option>
            <option value="adjustment">Adjustment</option>
          </Select>
        </Field>
        <Field label="Status" className="w-44">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="rejected">Rejected</option>
          </Select>
        </Field>
        <Button variant="outline" onClick={reload}>Refresh</Button>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <Table head={['Reference', 'Customer', 'Type', 'Amount', 'Status', 'Method', 'Date']}>
        {loading && !data ? (
          <LoadingRow cols={7} />
        ) : (data?.transactions.length ?? 0) === 0 ? (
          <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">No transactions found for these filters.</td></tr>
        ) : data!.transactions.map((t) => (
          <tr key={t.id} className="hover:bg-navy-50/40">
            <td className="px-4 py-3 text-xs font-medium text-navy-800">{t.reference}</td>
            <td className="px-4 py-3"><p className="font-medium text-navy-900">{t.customerName}</p><p className="text-xs text-slate-500">{t.customerEmail}</p></td>
            <td className="px-4 py-3 capitalize">{t.type}</td>
            <td className="px-4 py-3"><Money usdMinor={t.amountUsdMinor} /></td>
            <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
            <td className="px-4 py-3 text-xs text-slate-600">{t.method}</td>
            <td className="px-4 py-3 text-xs text-slate-500">{fmtDay(t.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}

/* =================================================== Announcements panel -- */
function AnnouncementsPanel() {
  const { toast } = useApp();
  const ann = useAsync<{ announcements: { id: number; title: string; body: string; isPublic: boolean; createdBy: string | null; createdAt: string }[] }>('/admin/announcements');
  const notif = useAsync<{ notifications: Notification[] }>('/admin/notifications');
  const customers = useAsync<{ customers: CustomerProfile[] }>('/admin/customers');

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<'all' | 'customer'>('all');
  const [customerId, setCustomerId] = useState('');
  const [publishPublic, setPublishPublic] = useState(true);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (audience === 'customer' && !customerId) {
      toast('Select a customer to message.', 'error');
      return;
    }
    setBusy(true);
    try {
      const r = await api.post<{ message: string }>('/admin/announcements', {
        title: title.trim(),
        body: body.trim(),
        audience,
        customerId: audience === 'customer' ? Number(customerId) : undefined,
        publishPublic: audience === 'all' ? publishPublic : false,
      });
      toast(r.message, 'success');
      setTitle('');
      setBody('');
      ann.reload();
      notif.reload();
    } catch (e2) {
      toast(errMsg(e2, 'Unable to send announcement.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-2">
        <Panel title="Compose message" subtitle="Publish a company announcement or send a direct message to a customer.">
          <form onSubmit={submit} className="space-y-4">
            <Field label="Audience">
              <Select value={audience} onChange={(e) => setAudience(e.target.value as 'all' | 'customer')}>
                <option value="all">All customers</option>
                <option value="customer">Individual customer</option>
              </Select>
            </Field>
            {audience === 'customer' && (
              <Field label="Customer">
                <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">Select a customer…</option>
                  {(customers.data?.customers || []).map((c) => (
                    <option key={c.id} value={c.id}>{c.fullName} — {c.email}</option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={140} placeholder="e.g. Scheduled maintenance notice" /></Field>
            <Field label="Message"><Textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={5} placeholder="Write the message shown to customers…" /></Field>
            {audience === 'all' && (
              <label className="flex items-start gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={publishPublic} onChange={(e) => setPublishPublic(e.target.checked)} className="mt-1 h-4 w-4 rounded border-navy-200 text-navy-800" />
                <span>Also publish on the public announcements page</span>
              </label>
            )}
            <Button type="submit" loading={busy} className="w-full">Send message</Button>
          </form>
        </Panel>
      </div>

      <div className="space-y-6 lg:col-span-3">
        <Panel title="Published announcements" action={<Button variant="outline" size="sm" onClick={ann.reload}>Refresh</Button>}>
          {ann.error && <Alert kind="error">{ann.error}</Alert>}
          {ann.loading && !ann.data ? (
            <div className="flex justify-center py-8"><Spinner className="h-5 w-5 text-navy-500" /></div>
          ) : (ann.data?.announcements.length ?? 0) === 0 ? (
            <EmptyState title="No announcements yet" hint="Published announcements appear here." />
          ) : (
            <ul className="divide-y divide-navy-50">
              {ann.data!.announcements.map((a) => (
                <li key={a.id} className="py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-navy-900">{a.title}</p>
                    <div className="flex items-center gap-2">
                      {a.isPublic && <Badge tone="gold">Public</Badge>}
                      <span className="text-[11px] text-slate-400">{fmtDay(a.createdAt)}</span>
                    </div>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-slate-600">{a.body}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recent customer notifications" action={<Button variant="outline" size="sm" onClick={notif.reload}>Refresh</Button>}>
          {notif.error && <Alert kind="error">{notif.error}</Alert>}
          {notif.loading && !notif.data ? (
            <div className="flex justify-center py-8"><Spinner className="h-5 w-5 text-navy-500" /></div>
          ) : (notif.data?.notifications.length ?? 0) === 0 ? (
            <EmptyState title="No notifications sent yet" />
          ) : (
            <ul className="divide-y divide-navy-50">
              {notif.data!.notifications.slice(0, 20).map((n) => (
                <li key={n.id} className="py-2.5 text-sm">
                  <p className="font-medium text-navy-800">{n.title}</p>
                  <p className="whitespace-pre-line text-xs text-slate-500">{n.body}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{n.customerName || 'System'} · {fmtDate(n.createdAt)} · {n.isRead ? 'Read' : 'Unread'}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ======================================================== Support panel -- */
function SupportPanel() {
  const { toast } = useApp();
  const { data, loading, error, reload } = useAsync<{ tickets: (Ticket & { customerName?: string | null })[] }>('/admin/support');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const tickets = data?.tickets ?? [];
  const selected = tickets.find((t) => t.id === selectedId) || null;
  useEffect(() => {
    if (selectedId === null && tickets.length) setSelectedId(tickets[0].id);
  }, [tickets, selectedId]);

  const sendReply = async () => {
    if (!selected) return;
    if (reply.trim().length < 2) {
      toast('Enter a reply message.', 'error');
      return;
    }
    setBusy(true);
    try {
      await api.post(`/admin/support/${selected.id}/reply`, { message: reply.trim() });
      toast('Reply sent to the customer.', 'success');
      setReply('');
      reload();
    } catch (e) {
      toast(errMsg(e, 'Unable to send reply.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (status: 'open' | 'answered' | 'closed') => {
    if (!selected) return;
    setBusy(true);
    try {
      await api.post(`/admin/support/${selected.id}/status`, { status });
      toast(`Ticket marked as ${status}.`, 'success');
      reload();
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-2">
        <Panel title="Support inbox" action={<Button variant="outline" size="sm" onClick={reload}>Refresh</Button>}>
          {error && <Alert kind="error">{error}</Alert>}
          {loading && !data ? (
            <div className="flex justify-center py-8"><Spinner className="h-5 w-5 text-navy-500" /></div>
          ) : tickets.length === 0 ? (
            <EmptyState title="No support tickets" hint="Customer enquiries will appear here." />
          ) : (
            <ul className="space-y-2">
              {tickets.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      t.id === selectedId ? 'border-gold-400 bg-gold-50/60' : 'border-navy-100 bg-white hover:border-navy-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-navy-900">{t.subject}</p>
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{t.name} · {t.reference} · {t.category}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Updated {fmtDay(t.updatedAt)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="lg:col-span-3">
        <Panel title={selected ? selected.subject : 'Select a ticket'} subtitle={selected ? `${selected.name} (${selected.email}) · ${selected.reference}` : 'Choose a ticket to read the conversation and reply.'}>
          {!selected ? (
            <EmptyState title="No ticket selected" />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selected.status} />
                <span className="text-xs text-slate-500">Category: {selected.category}</span>
                <div className="ml-auto flex gap-2">
                  <Button variant="outline" size="sm" loading={busy} disabled={selected.status === 'open'} onClick={() => setStatus('open')}>Reopen</Button>
                  <Button variant="soft" size="sm" loading={busy} disabled={selected.status === 'closed'} onClick={() => setStatus('closed')}>Close ticket</Button>
                </div>
              </div>

              <ul className="max-h-80 space-y-3 overflow-y-auto rounded-2xl border border-navy-100 bg-navy-50/40 p-3">
                {selected.messages.map((m) => (
                  <li key={m.id} className={`rounded-xl p-3 text-sm ${m.senderRole === 'admin' ? 'ml-6 bg-navy-800 text-white' : 'mr-6 bg-white text-navy-800 shadow-sm'}`}>
                    <p className="text-[11px] font-semibold uppercase tracking-wider opacity-70">{m.senderRole === 'admin' ? 'Sterling Crest Capital support' : m.senderName} · {fmtDate(m.createdAt)}</p>
                    <p className="mt-1 whitespace-pre-line">{m.body}</p>
                  </li>
                ))}
              </ul>

              {selected.status === 'closed' ? (
                <Alert kind="info">This ticket is closed. Reopen it to send a reply.</Alert>
              ) : (
                <div className="space-y-2">
                  <Textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} maxLength={4000} placeholder="Write a reply to the customer…" />
                  <div className="flex justify-end">
                    <Button loading={busy} onClick={sendReply}>Send reply</Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ============================================================ Audit panel -- */
function AuditPanel() {
  const { data, loading, error, reload } = useAsync<{ audit: { id: number; actorType: string; actorEmail: string | null; action: string; entityType: string | null; entityId: number | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null; createdAt: string }[] }>('/admin/audit');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Immutable audit trail of administrative and security-relevant actions.</p>
        <Button variant="outline" size="sm" onClick={reload}>Refresh</Button>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Table head={['Action', 'Actor', 'Entity', 'Before / after', 'When']}>
        {loading && !data ? (
          <LoadingRow cols={5} />
        ) : (data?.audit.length ?? 0) === 0 ? (
          <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">No audit entries recorded yet.</td></tr>
        ) : data!.audit.map((a) => (
          <tr key={a.id} className="align-top hover:bg-navy-50/40">
            <td className="px-4 py-3 font-medium text-navy-900">{a.action}</td>
            <td className="px-4 py-3 text-xs text-slate-600"><p>{a.actorEmail || 'System'}</p><p className="text-slate-400">{a.actorType}</p></td>
            <td className="px-4 py-3 text-xs text-slate-600">{a.entityType || '—'}{a.entityId ? ` #${a.entityId}` : ''}</td>
            <td className="max-w-xs px-4 py-3 text-[11px] text-slate-500">
              {(a.before || a.after) && (
                <details>
                  <summary className="cursor-pointer text-navy-600">View changes</summary>
                  <pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded-lg bg-navy-50/70 p-2">{JSON.stringify({ before: a.before, after: a.after })}</pre>
                </details>
              )}
            </td>
            <td className="px-4 py-3 text-xs text-slate-500">{fmtDate(a.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
