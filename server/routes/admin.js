import express from 'express';
import { z } from 'zod';
import { all, get, run, now, tx } from '../db.js';
import { requireAdmin } from '../auth.js';
import { logActivity, logAudit, notify } from '../audit.js';
import { SUPPORTED_CURRENCIES } from '../rates.js';
import {
  activityOut,
  customerOut,
  depositOut,
  investmentOut,
  messageOut,
  notificationOut,
  planOut,
  ticketOut,
  transactionOut,
  withdrawalOut,
} from '../serialize.js';

const router = express.Router();
router.use(requireAdmin);

function parse(schema, body) {
  const r = schema.safeParse(body || {});
  if (!r.success) {
    const issue = r.error.issues[0];
    return { error: issue ? issue.message : 'Invalid request.' };
  }
  return { data: r.data };
}

function fail(res, status, error) {
  return res.status(status).json({ error });
}

function money(n) {
  return `$${(Number(n) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// ---- Overview ----------------------------------------------------------------
router.get('/overview', (_req, res) => {
  const count = (sql, params = []) => Number((get(sql, params) || { n: 0 }).n || 0);
  const sum = (sql, params = []) => Number((get(sql, params) || { s: 0 }).s || 0);
  const recentActivity = all(
    `SELECT a.*, c.full_name AS customer_name, c.email AS customer_email
     FROM activity_log a LEFT JOIN customers c ON c.id = a.customer_id
     ORDER BY datetime(a.created_at) DESC, a.id DESC LIMIT 12`,
  );
  const audit = all('SELECT * FROM audit_log ORDER BY datetime(created_at) DESC, id DESC LIMIT 8');
  res.json({
    counts: {
      customers: count('SELECT COUNT(*) AS n FROM customers'),
      activeCustomers: count("SELECT COUNT(*) AS n FROM customers WHERE status = 'active'"),
      suspendedCustomers: count("SELECT COUNT(*) AS n FROM customers WHERE status = 'suspended'"),
      pendingVerification: count("SELECT COUNT(*) AS n FROM customers WHERE status = 'pending_verification'"),
      pendingDeposits: count("SELECT COUNT(*) AS n FROM deposit_requests WHERE status = 'pending'"),
      pendingWithdrawals: count("SELECT COUNT(*) AS n FROM withdrawal_requests WHERE status = 'pending'"),
      pendingInvestments: count("SELECT COUNT(*) AS n FROM investment_applications WHERE status = 'pending'"),
      activeInvestments: count("SELECT COUNT(*) AS n FROM investment_applications WHERE status = 'active'"),
      activePlans: count("SELECT COUNT(*) AS n FROM investment_plans WHERE status = 'active'"),
      totalPlans: count('SELECT COUNT(*) AS n FROM investment_plans'),
      openTickets: count("SELECT COUNT(*) AS n FROM support_tickets WHERE status <> 'closed'"),
      totalCustomerBalanceUsdMinor: sum('SELECT COALESCE(SUM(balance_usd_minor),0) AS s FROM customers'),
      totalDepositsUsdMinor: sum("SELECT COALESCE(SUM(amount_usd_minor),0) AS s FROM transactions WHERE type = 'deposit' AND status = 'completed'"),
      totalWithdrawalsUsdMinor: sum("SELECT COALESCE(SUM(-amount_usd_minor),0) AS s FROM transactions WHERE type = 'withdrawal' AND status = 'completed'"),
    },
    recentActivity: recentActivity.map((a) => ({ ...activityOut(a), customerName: a.customer_name, customerEmail: a.customer_email })),
    recentAudit: audit.map((a) => ({
      id: a.id,
      actorEmail: a.actor_email,
      action: a.action,
      entityType: a.entity_type,
      entityId: a.entity_id,
      createdAt: a.created_at,
    })),
  });
});

// ---- Customers ---------------------------------------------------------------
router.get('/customers', (req, res) => {
  const q = String(req.query.search || '').trim();
  const status = String(req.query.status || '').trim();
  const clauses = [];
  const params = [];
  if (q) {
    clauses.push('(full_name LIKE ? OR email LIKE ? OR phone LIKE ? OR country LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (status && ['active', 'suspended', 'pending_verification'].includes(status)) {
    clauses.push('status = ?');
    params.push(status);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = all(`SELECT * FROM customers ${where} ORDER BY datetime(created_at) DESC, id DESC LIMIT 200`, params);
  res.json({ customers: rows.map(customerOut) });
});

router.get('/customers/:id', (req, res) => {
  const id = Number(req.params.id);
  const c = get('SELECT * FROM customers WHERE id = ?', [id]);
  if (!c) return fail(res, 404, 'Customer not found.');
  const tickets = all('SELECT * FROM support_tickets WHERE customer_id = ? ORDER BY datetime(updated_at) DESC', [id]).map((t) => ({
    ...ticketOut(t),
    messages: all('SELECT * FROM support_messages WHERE ticket_id = ? ORDER BY id ASC', [t.id]).map(messageOut),
  }));
  res.json({
    customer: customerOut(c),
    transactions: all('SELECT * FROM transactions WHERE customer_id = ? ORDER BY datetime(created_at) DESC, id DESC LIMIT 100', [id]).map(transactionOut),
    investments: all('SELECT * FROM investment_applications WHERE customer_id = ? ORDER BY datetime(created_at) DESC', [id]).map(investmentOut),
    depositRequests: all('SELECT * FROM deposit_requests WHERE customer_id = ? ORDER BY datetime(created_at) DESC', [id]).map(depositOut),
    withdrawalRequests: all('SELECT * FROM withdrawal_requests WHERE customer_id = ? ORDER BY datetime(created_at) DESC', [id]).map(withdrawalOut),
    notifications: all('SELECT * FROM notifications WHERE customer_id = ? ORDER BY datetime(created_at) DESC LIMIT 30', [id]).map(notificationOut),
    activity: all('SELECT * FROM activity_log WHERE customer_id = ? ORDER BY datetime(created_at) DESC, id DESC LIMIT 50', [id]).map(activityOut),
    tickets,
    auditTrail: all("SELECT * FROM audit_log WHERE entity_type = 'customer' AND entity_id = ? ORDER BY datetime(created_at) DESC LIMIT 40", [id]).map((a) => ({
      id: a.id,
      actorEmail: a.actor_email,
      action: a.action,
      before: a.before_json ? JSON.parse(a.before_json) : null,
      after: a.after_json ? JSON.parse(a.after_json) : null,
      createdAt: a.created_at,
    })),
  });
});

router.post('/customers/:id/status', (req, res) => {
  const p = parse(z.object({ status: z.enum(['active', 'suspended']), reason: z.string().trim().max(300).optional().default('') }), req.body);
  if (p.error) return fail(res, 400, p.error);
  const c = get('SELECT * FROM customers WHERE id = ?', [Number(req.params.id)]);
  if (!c) return fail(res, 404, 'Customer not found.');
  if (c.status === 'pending_verification') return fail(res, 400, 'This customer has not verified their email address yet.');
  if (c.status === p.data.status) return fail(res, 400, `Account is already ${p.data.status}.`);

  tx(() => {
    run('UPDATE customers SET status = ?, updated_at = ? WHERE id = ?', [p.data.status, now(), c.id]);
    notify(
      c.id,
      p.data.status === 'suspended' ? 'Account suspended' : 'Account reactivated',
      p.data.status === 'suspended'
        ? `Your demonstration account has been suspended. ${p.data.reason || 'Please contact the client services desk for details.'}`
        : 'Your demonstration account has been reactivated. You can sign in and continue using the portal.',
      'account',
      req.user.email,
    );
    logActivity(c.id, 'admin', req.user.id, p.data.status === 'suspended' ? 'Account suspended by administrator' : 'Account reactivated by administrator', p.data.reason || null);
    logAudit(req.user, p.data.status === 'suspended' ? 'Customer account suspended' : 'Customer account activated', 'customer', c.id, { status: c.status }, { status: p.data.status, reason: p.data.reason || null });
  });
  res.json({ message: `Account ${p.data.status === 'suspended' ? 'suspended' : 'activated'}.`, customer: customerOut(get('SELECT * FROM customers WHERE id = ?', [c.id])) });
});

const adjustmentSchema = z.object({
  amountUsdMinor: z.coerce.number().int().refine((v) => v !== 0, 'Enter a non-zero adjustment amount.'),
  reason: z.string().trim().min(4, 'A reason is required for the audit trail.').max(300),
});

router.post('/customers/:id/adjustments', (req, res) => {
  const p = parse(adjustmentSchema, req.body);
  if (p.error) return fail(res, 400, p.error);
  const c = get('SELECT * FROM customers WHERE id = ?', [Number(req.params.id)]);
  if (!c) return fail(res, 404, 'Customer not found.');
  const before = c.balance_usd_minor;
  const after = before + p.data.amountUsdMinor;
  if (after < 0) return fail(res, 400, 'The adjustment would result in a negative balance and was declined.');

  const ref = `ADJ-${Date.now().toString().slice(-7)}`;
  tx(() => {
    run('UPDATE customers SET balance_usd_minor = ?, updated_at = ? WHERE id = ?', [after, now(), c.id]);
    run(
      `INSERT INTO transactions (reference, customer_id, type, amount_usd_minor, display_currency, display_amount_minor, status, method, note, is_demo, created_at, processed_at, processed_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [ref, c.id, 'adjustment', p.data.amountUsdMinor, c.display_currency || 'USD', p.data.amountUsdMinor, 'completed', 'Administrative correction', p.data.reason, 1, now(), now(), req.user.email],
    );
    notify(
      c.id,
      'Account record corrected',
      `An administrator corrected your demonstration account balance by ${p.data.amountUsdMinor > 0 ? '+' : '-'}${money(Math.abs(p.data.amountUsdMinor))}. Reason: ${p.data.reason}`,
      'account',
      req.user.email,
    );
    logActivity(c.id, 'admin', req.user.id, 'Balance adjusted by administrator', `${ref} — ${p.data.amountUsdMinor > 0 ? '+' : '-'}${money(Math.abs(p.data.amountUsdMinor))} — ${p.data.reason}`);
    logAudit(req.user, 'Customer balance adjusted', 'customer', c.id, { balanceUsdMinor: before }, { balanceUsdMinor: after, reason: p.data.reason, reference: ref });
  });
  res.json({
    message: `Balance corrected to ${money(after)}. The correction is recorded in the audit trail.`,
    customer: customerOut(get('SELECT * FROM customers WHERE id = ?', [c.id])),
  });
});

// ---- Investment plans --------------------------------------------------------
const planSchema = z.object({
  name: z.string().trim().min(3, 'Enter a plan name.').max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,20}$/, 'Code must be 3-20 characters (letters, numbers, hyphens).'),
  tier: z.string().trim().min(2, 'Enter a tier label.').max(40),
  minAmountUsd: z.coerce.number().min(1, 'Minimum amount must be at least USD 1.').max(10000000),
  maxAmountUsd: z.coerce.number().min(1, 'Maximum amount must be at least USD 1.').max(10000000),
  durationDays: z.coerce.number().int().min(1, 'Duration must be at least 1 day.').max(3650),
  description: z.string().trim().min(10, 'Enter a plan description.').max(2000),
  benefits: z.union([z.array(z.string()).max(12), z.string()]).optional(),
  riskInfo: z.string().trim().min(10, 'Risk information is required.').max(2000),
  status: z.enum(['active', 'inactive']).default('active'),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
});

function normalisePlan(data) {
  const benefits = Array.isArray(data.benefits)
    ? data.benefits
    : String(data.benefits || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
  return {
    ...data,
    benefits: benefits.slice(0, 12).map((b) => String(b).slice(0, 240)),
    minUsdMinor: Math.round(data.minAmountUsd * 100),
    maxUsdMinor: Math.round(data.maxAmountUsd * 100),
  };
}

router.get('/plans', (_req, res) => {
  const rows = all('SELECT * FROM investment_plans ORDER BY sort_order ASC, id ASC');
  res.json({ plans: rows.map(planOut) });
});

router.post('/plans', (req, res) => {
  const p = parse(planSchema, req.body);
  if (p.error) return fail(res, 400, p.error);
  const d = normalisePlan(p.data);
  if (d.minUsdMinor >= d.maxUsdMinor) return fail(res, 400, 'Maximum amount must be greater than the minimum amount.');
  const dupe = get('SELECT id FROM investment_plans WHERE code = ?', [d.code]);
  if (dupe) return fail(res, 409, 'A plan with that code already exists.');
  const t = now();
  const id = tx(() => {
    const newId = run(
      `INSERT INTO investment_plans (name, code, tier, min_amount_usd_minor, max_amount_usd_minor, duration_days, description, benefits_json, risk_info, status, sort_order, is_demo, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [d.name, d.code, d.tier, d.minUsdMinor, d.maxUsdMinor, d.durationDays, d.description, JSON.stringify(d.benefits), d.riskInfo, d.status, d.sortOrder, 1, t, t],
    ).lastId;
    logAudit(req.user, 'Investment plan created', 'plan', newId, null, { name: d.name, code: d.code, min: d.minUsdMinor, max: d.maxUsdMinor, durationDays: d.durationDays, status: d.status });
    return newId;
  });
  res.status(201).json({ message: 'Investment plan created.', plan: planOut(get('SELECT * FROM investment_plans WHERE id = ?', [id])) });
});

router.patch('/plans/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM investment_plans WHERE id = ?', [id]);
  if (!existing) return fail(res, 404, 'Plan not found.');
  const p = parse(planSchema, req.body);
  if (p.error) return fail(res, 400, p.error);
  const d = normalisePlan(p.data);
  if (d.minUsdMinor >= d.maxUsdMinor) return fail(res, 400, 'Maximum amount must be greater than the minimum amount.');
  const dupe = get('SELECT id FROM investment_plans WHERE code = ? AND id <> ?', [d.code, id]);
  if (dupe) return fail(res, 409, 'Another plan already uses that code.');
  tx(() => {
    run(
      `UPDATE investment_plans SET name = ?, code = ?, tier = ?, min_amount_usd_minor = ?, max_amount_usd_minor = ?, duration_days = ?, description = ?, benefits_json = ?, risk_info = ?, status = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
      [d.name, d.code, d.tier, d.minUsdMinor, d.maxUsdMinor, d.durationDays, d.description, JSON.stringify(d.benefits), d.riskInfo, d.status, d.sortOrder, now(), id],
    );
    logAudit(
      req.user,
      'Investment plan updated',
      'plan',
      id,
      { name: existing.name, min: existing.min_amount_usd_minor, max: existing.max_amount_usd_minor, durationDays: existing.duration_days, status: existing.status },
      { name: d.name, min: d.minUsdMinor, max: d.maxUsdMinor, durationDays: d.durationDays, status: d.status },
    );
  });
  res.json({ message: 'Investment plan updated.', plan: planOut(get('SELECT * FROM investment_plans WHERE id = ?', [id])) });
});

router.post('/plans/:id/status', (req, res) => {
  const p = parse(z.object({ status: z.enum(['active', 'inactive']) }), req.body);
  if (p.error) return fail(res, 400, p.error);
  const existing = get('SELECT * FROM investment_plans WHERE id = ?', [Number(req.params.id)]);
  if (!existing) return fail(res, 404, 'Plan not found.');
  tx(() => {
    run('UPDATE investment_plans SET status = ?, updated_at = ? WHERE id = ?', [p.data.status, now(), existing.id]);
    logAudit(req.user, p.data.status === 'active' ? 'Investment plan activated' : 'Investment plan deactivated', 'plan', existing.id, { status: existing.status }, { status: p.data.status });
  });
  res.json({ message: `Plan ${p.data.status === 'active' ? 'activated' : 'deactivated'}.`, plan: planOut(get('SELECT * FROM investment_plans WHERE id = ?', [existing.id])) });
});

// ---- Investment applications -------------------------------------------------
router.get('/investments', (req, res) => {
  const status = String(req.query.status || '').trim();
  const params = [];
  let where = '';
  if (status) {
    where = 'WHERE a.status = ?';
    params.push(status);
  }
  const rows = all(
    `SELECT a.*, c.full_name AS customer_name, c.email AS customer_email
     FROM investment_applications a LEFT JOIN customers c ON c.id = a.customer_id
     ${where} ORDER BY datetime(a.created_at) DESC, a.id DESC LIMIT 200`,
    params,
  );
  res.json({
    investments: rows.map((r) => ({ ...investmentOut(r), customerName: r.customer_name, customerEmail: r.customer_email })),
  });
});

router.post('/investments/:id/decision', (req, res) => {
  const p = parse(
    z.object({ decision: z.enum(['approve', 'reject']), note: z.string().trim().max(400).optional().default('') }),
    req.body,
  );
  if (p.error) return fail(res, 400, p.error);
  const appRow = get('SELECT * FROM investment_applications WHERE id = ?', [Number(req.params.id)]);
  if (!appRow) return fail(res, 404, 'Application not found.');
  if (appRow.status !== 'pending') return fail(res, 400, `This application is already ${appRow.status}.`);
  const c = get('SELECT * FROM customers WHERE id = ?', [appRow.customer_id]);
  if (!c) return fail(res, 404, 'Customer not found.');

  if (p.data.decision === 'approve') {
    if (c.balance_usd_minor < appRow.amount_usd_minor) {
      return fail(res, 400, `Insufficient demonstration balance: customer holds ${money(c.balance_usd_minor)} but the application is for ${money(appRow.amount_usd_minor)}.`);
    }
    const t = now();
    const start = new Date();
    const maturity = new Date(start.getTime() + appRow.duration_days * 86400000).toISOString();
    const txRef = `TX-${Date.now().toString().slice(-7)}`;
    tx(() => {
      run('UPDATE customers SET balance_usd_minor = balance_usd_minor - ?, updated_at = ? WHERE id = ?', [appRow.amount_usd_minor, t, c.id]);
      run(
        `INSERT INTO transactions (reference, customer_id, type, amount_usd_minor, display_currency, display_amount_minor, status, method, note, is_demo, created_at, processed_at, processed_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [txRef, c.id, 'investment', -appRow.amount_usd_minor, appRow.display_currency, -appRow.display_amount_minor, 'completed', 'Internal allocation', `${appRow.plan_name} — ${appRow.reference}`, 1, t, t, req.user.email],
      );
      run(
        "UPDATE investment_applications SET status = 'active', admin_note = ?, reviewed_at = ?, reviewed_by = ?, start_at = ?, maturity_at = ? WHERE id = ?",
        [p.data.note || null, t, req.user.email, start.toISOString(), maturity, appRow.id],
      );
      notify(
        c.id,
        'Investment application approved',
        `Your demonstration application ${appRow.reference} for the ${appRow.plan_name} (${money(appRow.amount_usd_minor)}) has been approved and is now recorded as active. This is a demonstration record only.`,
        'investment',
        req.user.email,
      );
      logActivity(c.id, 'admin', req.user.id, 'Investment application approved', `${appRow.reference} — ${appRow.plan_name} — ${money(appRow.amount_usd_minor)}`);
      logAudit(req.user, 'Investment application approved', 'investment', appRow.id, { status: 'pending', balanceUsdMinor: c.balance_usd_minor }, { status: 'active', balanceUsdMinor: c.balance_usd_minor - appRow.amount_usd_minor, note: p.data.note || null });
    });
    return res.json({ message: 'Application approved and recorded as an active demonstration holding.', investment: investmentOut(get('SELECT * FROM investment_applications WHERE id = ?', [appRow.id])) });
  }

  const t = now();
  tx(() => {
    run("UPDATE investment_applications SET status = 'rejected', admin_note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?", [
      p.data.note || null,
      t,
      req.user.email,
      appRow.id,
    ]);
    notify(c.id, 'Investment application declined', `Your demonstration application ${appRow.reference} for the ${appRow.plan_name} was not approved. ${p.data.note || 'Please contact the client services desk for details.'}`, 'investment', req.user.email);
    logActivity(c.id, 'admin', req.user.id, 'Investment application declined', `${appRow.reference} — ${p.data.note || 'no note provided'}`);
    logAudit(req.user, 'Investment application rejected', 'investment', appRow.id, { status: 'pending' }, { status: 'rejected', note: p.data.note || null });
  });
  res.json({ message: 'Application declined and the customer has been notified.', investment: investmentOut(get('SELECT * FROM investment_applications WHERE id = ?', [appRow.id])) });
});

// ---- Deposit requests --------------------------------------------------------
router.get('/deposits', (req, res) => {
  const status = String(req.query.status || '').trim();
  const params = [];
  let where = '';
  if (status) {
    where = 'WHERE d.status = ?';
    params.push(status);
  }
  const rows = all(
    `SELECT d.*, c.full_name AS customer_name, c.email AS customer_email, c.balance_usd_minor AS customer_balance
     FROM deposit_requests d LEFT JOIN customers c ON c.id = d.customer_id
     ${where} ORDER BY datetime(d.created_at) DESC, d.id DESC LIMIT 200`,
    params,
  );
  res.json({
    deposits: rows.map((r) => ({ ...depositOut(r), customerName: r.customer_name, customerEmail: r.customer_email, customerBalanceUsdMinor: r.customer_balance })),
  });
});

router.post('/deposits/:id/decision', (req, res) => {
  const p = parse(z.object({ decision: z.enum(['approve', 'reject']), note: z.string().trim().max(400).optional().default('') }), req.body);
  if (p.error) return fail(res, 400, p.error);
  const dep = get('SELECT * FROM deposit_requests WHERE id = ?', [Number(req.params.id)]);
  if (!dep) return fail(res, 404, 'Deposit request not found.');
  if (dep.status !== 'pending') return fail(res, 400, `This request is already ${dep.status}.`);
  const c = get('SELECT * FROM customers WHERE id = ?', [dep.customer_id]);
  if (!c) return fail(res, 404, 'Customer not found.');
  const t = now();

  if (p.data.decision === 'approve') {
    const ref = `TX-${Date.now().toString().slice(-7)}`;
    tx(() => {
      run('UPDATE customers SET balance_usd_minor = balance_usd_minor + ?, updated_at = ? WHERE id = ?', [dep.amount_usd_minor, t, c.id]);
      run(
        `INSERT INTO transactions (reference, customer_id, type, amount_usd_minor, display_currency, display_amount_minor, status, method, note, is_demo, created_at, processed_at, processed_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [ref, c.id, 'deposit', dep.amount_usd_minor, dep.display_currency, dep.display_amount_minor, 'completed', dep.method, `Deposit request ${dep.reference} approved (demonstration)`, 1, t, t, req.user.email],
      );
      run("UPDATE deposit_requests SET status = 'approved', admin_note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?", [p.data.note || null, t, req.user.email, dep.id]);
      notify(c.id, 'Deposit request approved', `Your demonstration deposit request ${dep.reference} (${money(dep.amount_usd_minor)}) has been approved and recorded on your demonstration ledger. No real funds were transferred.`, 'transaction', req.user.email);
      logActivity(c.id, 'admin', req.user.id, 'Deposit request approved', `${dep.reference} — ${money(dep.amount_usd_minor)}`);
      logAudit(req.user, 'Deposit request approved', 'deposit', dep.id, { status: 'pending', balanceUsdMinor: c.balance_usd_minor }, { status: 'approved', balanceUsdMinor: c.balance_usd_minor + dep.amount_usd_minor });
    });
    return res.json({ message: 'Deposit request approved and recorded on the demonstration ledger.', deposit: depositOut(get('SELECT * FROM deposit_requests WHERE id = ?', [dep.id])) });
  }

  tx(() => {
    run("UPDATE deposit_requests SET status = 'rejected', admin_note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?", [p.data.note || null, t, req.user.email, dep.id]);
    notify(c.id, 'Deposit request declined', `Your demonstration deposit request ${dep.reference} was declined. ${p.data.note || 'Please contact the client services desk for details.'}`, 'transaction', req.user.email);
    logActivity(c.id, 'admin', req.user.id, 'Deposit request declined', `${dep.reference} — ${p.data.note || 'no note provided'}`);
    logAudit(req.user, 'Deposit request rejected', 'deposit', dep.id, { status: 'pending' }, { status: 'rejected', note: p.data.note || null });
  });
  res.json({ message: 'Deposit request declined and the customer has been notified.', deposit: depositOut(get('SELECT * FROM deposit_requests WHERE id = ?', [dep.id])) });
});

// ---- Withdrawal requests -----------------------------------------------------
router.get('/withdrawals', (req, res) => {
  const status = String(req.query.status || '').trim();
  const params = [];
  let where = '';
  if (status) {
    where = 'WHERE w.status = ?';
    params.push(status);
  }
  const rows = all(
    `SELECT w.*, c.full_name AS customer_name, c.email AS customer_email, c.balance_usd_minor AS customer_balance
     FROM withdrawal_requests w LEFT JOIN customers c ON c.id = w.customer_id
     ${where} ORDER BY datetime(w.created_at) DESC, w.id DESC LIMIT 200`,
    params,
  );
  res.json({
    withdrawals: rows.map((r) => ({ ...withdrawalOut(r), customerName: r.customer_name, customerEmail: r.customer_email, customerBalanceUsdMinor: r.customer_balance })),
  });
});

router.post('/withdrawals/:id/decision', (req, res) => {
  const p = parse(z.object({ decision: z.enum(['approve', 'reject']), note: z.string().trim().max(400).optional().default('') }), req.body);
  if (p.error) return fail(res, 400, p.error);
  const w = get('SELECT * FROM withdrawal_requests WHERE id = ?', [Number(req.params.id)]);
  if (!w) return fail(res, 404, 'Withdrawal request not found.');
  if (w.status !== 'pending') return fail(res, 400, `This request is already ${w.status}.`);
  const c = get('SELECT * FROM customers WHERE id = ?', [w.customer_id]);
  if (!c) return fail(res, 404, 'Customer not found.');
  const t = now();

  if (p.data.decision === 'approve') {
    if (c.balance_usd_minor < w.amount_usd_minor) {
      return fail(res, 400, `Insufficient demonstration balance: customer holds ${money(c.balance_usd_minor)} but the request is for ${money(w.amount_usd_minor)}.`);
    }
    const ref = `TX-${Date.now().toString().slice(-7)}`;
    tx(() => {
      run('UPDATE customers SET balance_usd_minor = balance_usd_minor - ?, updated_at = ? WHERE id = ?', [w.amount_usd_minor, t, c.id]);
      run(
        `INSERT INTO transactions (reference, customer_id, type, amount_usd_minor, display_currency, display_amount_minor, status, method, note, is_demo, created_at, processed_at, processed_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [ref, c.id, 'withdrawal', -w.amount_usd_minor, w.display_currency, -w.display_amount_minor, 'completed', w.method, `Withdrawal request ${w.reference} approved (demonstration)`, 1, t, t, req.user.email],
      );
      run("UPDATE withdrawal_requests SET status = 'approved', admin_note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?", [p.data.note || null, t, req.user.email, w.id]);
      notify(c.id, 'Withdrawal request approved', `Your demonstration withdrawal request ${w.reference} (${money(w.amount_usd_minor)}) has been approved and recorded on your demonstration ledger. No real funds were transferred.`, 'transaction', req.user.email);
      logActivity(c.id, 'admin', req.user.id, 'Withdrawal request approved', `${w.reference} — ${money(w.amount_usd_minor)}`);
      logAudit(req.user, 'Withdrawal request approved', 'withdrawal', w.id, { status: 'pending', balanceUsdMinor: c.balance_usd_minor }, { status: 'approved', balanceUsdMinor: c.balance_usd_minor - w.amount_usd_minor });
    });
    return res.json({ message: 'Withdrawal request approved and recorded on the demonstration ledger.', withdrawal: withdrawalOut(get('SELECT * FROM withdrawal_requests WHERE id = ?', [w.id])) });
  }

  tx(() => {
    run("UPDATE withdrawal_requests SET status = 'rejected', admin_note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?", [p.data.note || null, t, req.user.email, w.id]);
    notify(c.id, 'Withdrawal request declined', `Your demonstration withdrawal request ${w.reference} was declined. ${p.data.note || 'Please contact the client services desk for details.'}`, 'transaction', req.user.email);
    logActivity(c.id, 'admin', req.user.id, 'Withdrawal request declined', `${w.reference} — ${p.data.note || 'no note provided'}`);
    logAudit(req.user, 'Withdrawal request rejected', 'withdrawal', w.id, { status: 'pending' }, { status: 'rejected', note: p.data.note || null });
  });
  res.json({ message: 'Withdrawal request declined and the customer has been notified.', withdrawal: withdrawalOut(get('SELECT * FROM withdrawal_requests WHERE id = ?', [w.id])) });
});

// ---- Transactions ------------------------------------------------------------
router.get('/transactions', (req, res) => {
  const q = String(req.query.search || '').trim();
  const type = String(req.query.type || '').trim();
  const status = String(req.query.status || '').trim();
  const clauses = [];
  const params = [];
  if (q) {
    clauses.push('(t.reference LIKE ? OR c.full_name LIKE ? OR c.email LIKE ? OR t.note LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (['deposit', 'withdrawal', 'investment', 'adjustment'].includes(type)) {
    clauses.push('t.type = ?');
    params.push(type);
  }
  if (['pending', 'completed', 'rejected'].includes(status)) {
    clauses.push('t.status = ?');
    params.push(status);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = all(
    `SELECT t.*, c.full_name AS customer_name, c.email AS customer_email
     FROM transactions t LEFT JOIN customers c ON c.id = t.customer_id
     ${where} ORDER BY datetime(t.created_at) DESC, t.id DESC LIMIT 250`,
    params,
  );
  res.json({ transactions: rows.map((r) => ({ ...transactionOut(r), customerName: r.customer_name, customerEmail: r.customer_email })) });
});

// ---- Announcements & notifications ------------------------------------------
const announcementSchema = z.object({
  title: z.string().trim().min(3, 'Enter a title.').max(140),
  body: z.string().trim().min(10, 'Enter a message of at least 10 characters.').max(3000),
  audience: z.enum(['all', 'customer']).default('all'),
  customerId: z.coerce.number().int().positive().optional().nullable(),
  publishPublic: z.boolean().default(false),
});

router.get('/announcements', (_req, res) => {
  const rows = all('SELECT * FROM announcements ORDER BY datetime(created_at) DESC, id DESC LIMIT 50');
  res.json({
    announcements: rows.map((r) => ({ id: r.id, title: r.title, body: r.body, isPublic: !!r.is_public, createdBy: r.created_by, createdAt: r.created_at })),
  });
});

router.get('/notifications', (_req, res) => {
  const rows = all(
    `SELECT n.*, c.full_name AS customer_name, c.email AS customer_email
     FROM notifications n LEFT JOIN customers c ON c.id = n.customer_id
     ORDER BY datetime(n.created_at) DESC, n.id DESC LIMIT 100`,
  );
  res.json({
    notifications: rows.map((r) => ({ ...notificationOut(r), customerName: r.customer_name, customerEmail: r.customer_email })),
  });
});

router.post('/announcements', (req, res) => {
  const p = parse(announcementSchema, req.body);
  if (p.error) return fail(res, 400, p.error);
  const { title, body, audience, customerId, publishPublic } = p.data;
  let targets = [];
  if (audience === 'customer') {
    if (!customerId) return fail(res, 400, 'Select a customer to message.');
    const c = get('SELECT id FROM customers WHERE id = ?', [customerId]);
    if (!c) return fail(res, 404, 'Customer not found.');
    targets = [c.id];
  } else {
    targets = all('SELECT id FROM customers').map((r) => r.id);
  }
  const t = now();
  tx(() => {
    if (publishPublic) {
      run('INSERT INTO announcements (title, body, is_public, created_by, created_at) VALUES (?,?,?,?,?)', [title, body, 1, req.user.email, t]);
    }
    for (const id of targets) {
      notify(id, title, body, audience === 'all' && publishPublic ? 'announcement' : 'account', req.user.email);
    }
    logAudit(req.user, audience === 'all' ? 'Announcement published' : 'Customer message sent', 'announcement', null, null, {
      title,
      audience,
      recipients: targets.length,
      public: !!publishPublic,
    });
  });
  res.status(201).json({
    message: publishPublic
      ? `Announcement published to ${targets.length} customer${targets.length === 1 ? '' : 's'} and added to the public announcements page.`
      : `Message sent to ${targets.length} customer${targets.length === 1 ? '' : 's'}.`,
    recipients: targets.length,
  });
});

// ---- Support desk ------------------------------------------------------------
router.get('/support', (_req, res) => {
  const tickets = all(
    `SELECT s.*, c.full_name AS customer_name
     FROM support_tickets s LEFT JOIN customers c ON c.id = s.customer_id
     ORDER BY datetime(s.updated_at) DESC, s.id DESC LIMIT 200`,
  ).map((t) => ({
    ...ticketOut(t),
    customerName: t.customer_name,
    messages: all('SELECT * FROM support_messages WHERE ticket_id = ? ORDER BY id ASC', [t.id]).map(messageOut),
  }));
  res.json({ tickets });
});

router.post('/support/:id/reply', (req, res) => {
  const p = parse(z.object({ message: z.string().trim().min(2, 'Enter a reply.').max(4000) }), req.body);
  if (p.error) return fail(res, 400, p.error);
  const ticket = get('SELECT * FROM support_tickets WHERE id = ?', [Number(req.params.id)]);
  if (!ticket) return fail(res, 404, 'Ticket not found.');
  if (ticket.status === 'closed') return fail(res, 400, 'Reopen the ticket before replying.');
  const t = now();
  tx(() => {
    run('INSERT INTO support_messages (ticket_id, sender_role, sender_name, body, created_at) VALUES (?,?,?,?,?)', [
      ticket.id,
      'admin',
      'Client Services',
      p.data.message,
      t,
    ]);
    run("UPDATE support_tickets SET status = 'answered', updated_at = ? WHERE id = ?", [t, ticket.id]);
    if (ticket.customer_id) {
      notify(ticket.customer_id, `Support response — ${ticket.subject}`, `The client services desk replied to your request ${ticket.reference}. Open your support history to read the full response.`, 'support', req.user.email);
      logActivity(ticket.customer_id, 'admin', req.user.id, 'Support response sent', `${ticket.reference} — ${ticket.subject}`);
    }
    logAudit(req.user, 'Support ticket reply sent', 'support', ticket.id, { status: ticket.status }, { status: 'answered' });
  });
  res.json({
    message: 'Reply sent.',
    ticket: {
      ...ticketOut(get('SELECT * FROM support_tickets WHERE id = ?', [ticket.id])),
      messages: all('SELECT * FROM support_messages WHERE ticket_id = ? ORDER BY id ASC', [ticket.id]).map(messageOut),
    },
  });
});

router.post('/support/:id/status', (req, res) => {
  const p = parse(z.object({ status: z.enum(['open', 'answered', 'closed']) }), req.body);
  if (p.error) return fail(res, 400, p.error);
  const ticket = get('SELECT * FROM support_tickets WHERE id = ?', [Number(req.params.id)]);
  if (!ticket) return fail(res, 404, 'Ticket not found.');
  tx(() => {
    run('UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?', [p.data.status, now(), ticket.id]);
    logAudit(req.user, 'Support ticket status changed', 'support', ticket.id, { status: ticket.status }, { status: p.data.status });
  });
  res.json({ message: `Ticket marked as ${p.data.status}.`, ticket: ticketOut(get('SELECT * FROM support_tickets WHERE id = ?', [ticket.id])) });
});

// ---- Audit log ---------------------------------------------------------------
router.get('/audit', (req, res) => {
  const limit = Math.min(300, Math.max(1, Number(req.query.limit) || 120));
  const rows = all('SELECT * FROM audit_log ORDER BY datetime(created_at) DESC, id DESC LIMIT ?', [limit]);
  res.json({
    audit: rows.map((r) => ({
      id: r.id,
      actorType: r.actor_type,
      actorEmail: r.actor_email,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      before: r.before_json ? JSON.parse(r.before_json) : null,
      after: r.after_json ? JSON.parse(r.after_json) : null,
      createdAt: r.created_at,
    })),
  });
});

router.get('/currencies', (_req, res) => {
  res.json({ currencies: SUPPORTED_CURRENCIES });
});

export default router;
