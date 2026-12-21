import express from 'express';
import { z } from 'zod';
import { all, get, run, now, tx } from '../db.js';
import { requireCustomer } from '../auth.js';
import { logActivity, notify } from '../audit.js';
import { getRates, toDisplayMinor, toUsdMinor, SUPPORTED_CURRENCIES } from '../rates.js';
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
router.use(requireCustomer);

function fail(res, status, error) {
  return res.status(status).json({ error });
}

function parse(schema, body) {
  const r = schema.safeParse(body || {});
  if (!r.success) {
    const issue = r.error.issues[0];
    return { error: issue ? issue.message : 'Invalid request.' };
  }
  return { data: r.data };
}

function ownCustomer(req) {
  return get('SELECT * FROM customers WHERE id = ?', [req.user.id]);
}

function makeRef(prefix) {
  return `${prefix}-${Date.now().toString().slice(-7)}${Math.floor(Math.random() * 90 + 10)}`;
}

async function convert(req, displayMinor, currency) {
  const rates = await getRates();
  const cur = SUPPORTED_CURRENCIES.includes(currency) ? currency : 'USD';
  const usd = toUsdMinor(displayMinor, cur, rates.rates);
  return { currency: cur, usdMinor: usd, displayMinor, rates };
}

// ---- Dashboard --------------------------------------------------------------
router.get('/dashboard', async (req, res) => {
  const c = ownCustomer(req);
  const rates = (await getRates()).rates;
  const investments = all('SELECT * FROM investment_applications WHERE customer_id = ? ORDER BY datetime(created_at) DESC', [c.id]);
  const transactions = all('SELECT * FROM transactions WHERE customer_id = ? ORDER BY datetime(created_at) DESC LIMIT 60', [c.id]);
  const deposits = all('SELECT * FROM deposit_requests WHERE customer_id = ? ORDER BY datetime(created_at) DESC LIMIT 30', [c.id]);
  const withdrawals = all('SELECT * FROM withdrawal_requests WHERE customer_id = ? ORDER BY datetime(created_at) DESC LIMIT 30', [c.id]);
  const notifications = all('SELECT * FROM notifications WHERE customer_id = ? ORDER BY datetime(created_at) DESC LIMIT 12', [c.id]);
  const activity = all('SELECT * FROM activity_log WHERE customer_id = ? ORDER BY datetime(created_at) DESC, id DESC LIMIT 15', [c.id]);

  const totalDeposited = get("SELECT COALESCE(SUM(amount_usd_minor),0) AS s FROM transactions WHERE customer_id = ? AND type = 'deposit' AND status = 'completed'", [c.id]);
  const totalWithdrawn = get("SELECT COALESCE(SUM(-amount_usd_minor),0) AS s FROM transactions WHERE customer_id = ? AND type = 'withdrawal' AND status = 'completed'", [c.id]);
  const pendingDeposits = get("SELECT COUNT(*) AS n, COALESCE(SUM(amount_usd_minor),0) AS s FROM deposit_requests WHERE customer_id = ? AND status = 'pending'", [c.id]);
  const pendingWithdrawals = get("SELECT COUNT(*) AS n, COALESCE(SUM(amount_usd_minor),0) AS s FROM withdrawal_requests WHERE customer_id = ? AND status = 'pending'", [c.id]);
  const pendingInvestments = get("SELECT COUNT(*) AS n, COALESCE(SUM(amount_usd_minor),0) AS s FROM investment_applications WHERE customer_id = ? AND status = 'pending'", [c.id]);
  const unread = get('SELECT COUNT(*) AS n FROM notifications WHERE customer_id = ? AND is_read = 0', [c.id]);

  const activeInvestments = investments.filter((i) => i.status === 'active');
  const activeInvested = activeInvestments.reduce((s, i) => s + i.amount_usd_minor, 0);

  res.json({
    profile: customerOut(c),
    balanceUsdMinor: c.balance_usd_minor,
    summary: {
      totalDepositedUsdMinor: Number(totalDeposited.s),
      totalWithdrawnUsdMinor: Number(totalWithdrawn.s),
      totalInvestedUsdMinor: activeInvested,
      activeInvestmentsCount: activeInvestments.length,
      pendingRequestsCount: Number(pendingDeposits.n) + Number(pendingWithdrawals.n) + Number(pendingInvestments.n),
      pendingUsdMinor: Number(pendingDeposits.s) + Number(pendingWithdrawals.s) + Number(pendingInvestments.s),
      unreadNotifications: Number(unread.n),
    },
    investments: investments.map(investmentOut),
    transactions: transactions.map(transactionOut),
    depositRequests: deposits.map(depositOut),
    withdrawalRequests: withdrawals.map(withdrawalOut),
    notifications: notifications.map(notificationOut),
    activity: activity.map(activityOut),
    conversions: { base: 'USD', rates },
  });
});

// ---- Plans -------------------------------------------------------------------
router.get('/plans', (_req, res) => {
  const rows = all("SELECT * FROM investment_plans WHERE status = 'active' ORDER BY sort_order ASC, id ASC");
  res.json({ plans: rows.map(planOut) });
});

// ---- Investment applications ------------------------------------------------
const investSchema = z.object({
  planId: z.coerce.number().int().positive('Select an investment plan.'),
  amount: z.coerce.number().positive('Enter an investment amount.').max(100000000),
  currency: z.string().length(3).default('USD'),
  note: z.string().trim().max(500).optional().default(''),
});

router.post('/investments', async (req, res) => {
  const p = parse(investSchema, req.body);
  if (p.error) return fail(res, 400, p.error);
  const c = ownCustomer(req);
  const plan = get('SELECT * FROM investment_plans WHERE id = ?', [p.data.planId]);
  if (!plan || plan.status !== 'active') return fail(res, 400, 'This investment plan is not currently available.');
  const cur = SUPPORTED_CURRENCIES.includes(p.data.currency) ? p.data.currency : 'USD';
  const displayMinor = Math.round(p.data.amount * 100);
  const conv = await convert(req, displayMinor, cur);
  const usdMinor = conv.usdMinor;

  if (usdMinor < plan.min_amount_usd_minor || usdMinor > plan.max_amount_usd_minor) {
    const rates = conv.rates.rates;
    const min = (toDisplayMinor(plan.min_amount_usd_minor, cur, rates) / 100).toFixed(2);
    const max = (toDisplayMinor(plan.max_amount_usd_minor, cur, rates) / 100).toFixed(2);
    return fail(
      res,
      400,
      `The ${plan.name} accepts amounts between ${cur} ${Number(min).toLocaleString('en-US', { minimumFractionDigits: 2 })} and ${cur} ${Number(max).toLocaleString('en-US', { minimumFractionDigits: 2 })} (converted at current indicative rates).`,
    );
  }

  const ref = makeRef('INV');
  const t = now();
  const id = tx(() => {
    const newId = run(
      `INSERT INTO investment_applications (reference, customer_id, plan_id, plan_name, amount_usd_minor, display_currency, display_amount_minor, duration_days, status, note, is_demo, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [ref, c.id, plan.id, plan.name, usdMinor, cur, displayMinor, plan.duration_days, 'pending', p.data.note || null, 1, t],
    ).lastId;
    logActivity(c.id, 'customer', c.id, 'Investment application submitted', `${ref} — ${plan.name} (demonstration)`);
    notify(c.id, 'Investment application received', `Your demonstration application ${ref} for the ${plan.name} has been received and is awaiting review.`, 'investment');
    return newId;
  });
  res.status(201).json({
    message: `Demonstration application ${ref} submitted. An administrator will review it and the record will update in your portal.`,
    application: investmentOut(get('SELECT * FROM investment_applications WHERE id = ?', [id])),
  });
});

// ---- Deposits ----------------------------------------------------------------
const depositSchema = z.object({
  amount: z.coerce.number().positive('Enter an amount.').max(100000000),
  currency: z.string().length(3).default('USD'),
  method: z.enum(['Bank transfer', 'Card', 'Digital wallet']).default('Bank transfer'),
  externalReference: z.string().trim().max(80).optional().default(''),
  note: z.string().trim().max(500).optional().default(''),
});

router.post('/deposits', async (req, res) => {
  const p = parse(depositSchema, req.body);
  if (p.error) return fail(res, 400, p.error);
  const c = ownCustomer(req);
  const displayMinor = Math.round(p.data.amount * 100);
  const conv = await convert(req, displayMinor, p.data.currency);
  if (conv.usdMinor < 5000) return fail(res, 400, 'The minimum demonstration deposit request is the equivalent of USD 50.');
  if (conv.usdMinor > 50000000) return fail(res, 400, 'Demonstration deposit requests are capped at the equivalent of USD 500,000.');

  const ref = makeRef('DEP');
  const id = tx(() => {
    const newId = run(
      `INSERT INTO deposit_requests (reference, customer_id, amount_usd_minor, display_currency, display_amount_minor, method, external_reference, note, status, is_demo, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [ref, c.id, conv.usdMinor, conv.currency, displayMinor, p.data.method, p.data.externalReference || null, p.data.note || null, 'pending', 1, now()],
    ).lastId;
    logActivity(c.id, 'customer', c.id, 'Deposit request submitted', `${ref} — awaiting administrator review (demonstration)`);
    notify(c.id, 'Deposit request received', `Your demonstration deposit request ${ref} is awaiting review by an administrator.`, 'transaction');
    return newId;
  });
  res.status(201).json({
    message: `Demonstration deposit request ${ref} recorded. No real funds are collected or transferred in this environment.`,
    request: depositOut(get('SELECT * FROM deposit_requests WHERE id = ?', [id])),
  });
});

// ---- Withdrawals -------------------------------------------------------------
const withdrawalSchema = z.object({
  amount: z.coerce.number().positive('Enter an amount.').max(100000000),
  currency: z.string().length(3).default('USD'),
  method: z.enum(['Bank transfer', 'Digital wallet']).default('Bank transfer'),
  destination: z.string().trim().min(4, 'Enter the destination account or wallet reference.').max(120),
  note: z.string().trim().max(500).optional().default(''),
});

router.post('/withdrawals', async (req, res) => {
  const p = parse(withdrawalSchema, req.body);
  if (p.error) return fail(res, 400, p.error);
  const c = ownCustomer(req);
  const displayMinor = Math.round(p.data.amount * 100);
  const conv = await convert(req, displayMinor, p.data.currency);
  const pending = get("SELECT COALESCE(SUM(amount_usd_minor),0) AS s FROM withdrawal_requests WHERE customer_id = ? AND status = 'pending'", [c.id]);
  const available = c.balance_usd_minor - Number(pending.s);
  if (conv.usdMinor > available) {
    return fail(res, 400, 'The requested amount exceeds your available demonstration balance (after pending withdrawal requests).');
  }
  if (conv.usdMinor < 5000) return fail(res, 400, 'The minimum demonstration withdrawal request is the equivalent of USD 50.');

  const ref = makeRef('WDR');
  const id = tx(() => {
    const newId = run(
      `INSERT INTO withdrawal_requests (reference, customer_id, amount_usd_minor, display_currency, display_amount_minor, method, destination, note, status, is_demo, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [ref, c.id, conv.usdMinor, conv.currency, displayMinor, p.data.method, p.data.destination, p.data.note || null, 'pending', 1, now()],
    ).lastId;
    logActivity(c.id, 'customer', c.id, 'Withdrawal request submitted', `${ref} — awaiting administrator review (demonstration)`);
    notify(c.id, 'Withdrawal request received', `Your demonstration withdrawal request ${ref} is awaiting review by an administrator.`, 'transaction');
    return newId;
  });
  res.status(201).json({
    message: `Demonstration withdrawal request ${ref} recorded. No real funds are transferred in this environment.`,
    request: withdrawalOut(get('SELECT * FROM withdrawal_requests WHERE id = ?', [id])),
  });
});

// ---- Lists -------------------------------------------------------------------
router.get('/transactions', (req, res) => {
  const rows = all('SELECT * FROM transactions WHERE customer_id = ? ORDER BY datetime(created_at) DESC, id DESC LIMIT 200', [req.user.id]);
  res.json({ transactions: rows.map(transactionOut) });
});

router.get('/investments', (req, res) => {
  const rows = all('SELECT * FROM investment_applications WHERE customer_id = ? ORDER BY datetime(created_at) DESC, id DESC', [req.user.id]);
  res.json({ investments: rows.map(investmentOut) });
});

router.get('/notifications', (req, res) => {
  const rows = all('SELECT * FROM notifications WHERE customer_id = ? ORDER BY datetime(created_at) DESC, id DESC LIMIT 100', [req.user.id]);
  res.json({ notifications: rows.map(notificationOut) });
});

router.post('/notifications/read-all', (req, res) => {
  run('UPDATE notifications SET is_read = 1 WHERE customer_id = ? AND is_read = 0', [req.user.id]);
  res.json({ message: 'All notifications marked as read.' });
});

router.post('/notifications/:id/read', (req, res) => {
  const id = Number(req.params.id);
  const n = get('SELECT * FROM notifications WHERE id = ? AND customer_id = ?', [id, req.user.id]);
  if (!n) return fail(res, 404, 'Notification not found.');
  run('UPDATE notifications SET is_read = 1 WHERE id = ?', [id]);
  res.json({ message: 'Notification marked as read.' });
});

// ---- Profile -----------------------------------------------------------------
const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
  phone: z
    .string()
    .trim()
    .min(6, 'Enter a valid phone number.')
    .max(30)
    .regex(/^[0-9+()\-.\s]+$/, 'Phone number contains invalid characters.'),
  country: z.string().trim().min(2, 'Enter your country of residence.').max(80),
  displayCurrency: z.enum(SUPPORTED_CURRENCIES).default('USD'),
});

router.patch('/profile', (req, res) => {
  const p = parse(profileSchema, req.body);
  if (p.error) return fail(res, 400, p.error);
  const c = ownCustomer(req);
  run('UPDATE customers SET full_name = ?, phone = ?, country = ?, display_currency = ?, updated_at = ? WHERE id = ?', [
    p.data.fullName,
    p.data.phone,
    p.data.country,
    p.data.displayCurrency,
    now(),
    c.id,
  ]);
  logActivity(c.id, 'customer', c.id, 'Profile updated', 'Contact details or display currency changed');
  res.json({ message: 'Profile updated.', profile: customerOut(ownCustomer(req)) });
});

// ---- Support centre ----------------------------------------------------------
router.get('/support', (req, res) => {
  const tickets = all('SELECT * FROM support_tickets WHERE customer_id = ? ORDER BY datetime(updated_at) DESC, id DESC', [req.user.id]);
  const out = tickets.map((t) => ({
    ...ticketOut(t),
    messages: all('SELECT * FROM support_messages WHERE ticket_id = ? ORDER BY id ASC', [t.id]).map(messageOut),
  }));
  res.json({ tickets: out });
});

const ticketSchema = z.object({
  subject: z.string().trim().min(3, 'Enter a subject.').max(140),
  category: z.enum(['general', 'account', 'investments', 'verification', 'technical']).default('general'),
  message: z.string().trim().min(10, 'Please describe your request in at least 10 characters.').max(4000),
});

router.post('/support', (req, res) => {
  const p = parse(ticketSchema, req.body);
  if (p.error) return fail(res, 400, p.error);
  const c = ownCustomer(req);
  const ref = makeRef('SUP');
  const t = now();
  const id = tx(() => {
    const newId = run(
      'INSERT INTO support_tickets (reference, customer_id, name, email, subject, category, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
      [ref, c.id, c.full_name, c.email, p.data.subject, p.data.category, 'open', t, t],
    ).lastId;
    run('INSERT INTO support_messages (ticket_id, sender_role, sender_name, body, created_at) VALUES (?,?,?,?,?)', [
      newId,
      'customer',
      c.full_name,
      p.data.message,
      t,
    ]);
    logActivity(c.id, 'customer', c.id, 'Support request submitted', `${ref} — ${p.data.subject}`);
    return newId;
  });
  const ticket = get('SELECT * FROM support_tickets WHERE id = ?', [id]);
  res.status(201).json({
    message: `Support request ${ref} submitted. You can follow the response in your support history.`,
    ticket: { ...ticketOut(ticket), messages: all('SELECT * FROM support_messages WHERE ticket_id = ?', [id]).map(messageOut) },
  });
});

router.post('/support/:id/messages', (req, res) => {
  const p = parse(z.object({ message: z.string().trim().min(1, 'Enter a message.').max(4000) }), req.body);
  if (p.error) return fail(res, 400, p.error);
  const ticket = get('SELECT * FROM support_tickets WHERE id = ? AND customer_id = ?', [Number(req.params.id), req.user.id]);
  if (!ticket) return fail(res, 404, 'Support request not found.');
  if (ticket.status === 'closed') return fail(res, 400, 'This request is closed. Please open a new request.');
  const t = now();
  tx(() => {
    run('INSERT INTO support_messages (ticket_id, sender_role, sender_name, body, created_at) VALUES (?,?,?,?,?)', [
      ticket.id,
      'customer',
      req.user.fullName,
      p.data.message,
      t,
    ]);
    run("UPDATE support_tickets SET status = 'open', updated_at = ? WHERE id = ?", [t, ticket.id]);
    logActivity(req.user.id, 'customer', req.user.id, 'Support request updated', `${ticket.reference} — customer replied`);
  });
  res.json({
    message: 'Reply sent to the client services desk.',
    ticket: {
      ...ticketOut(get('SELECT * FROM support_tickets WHERE id = ?', [ticket.id])),
      messages: all('SELECT * FROM support_messages WHERE ticket_id = ? ORDER BY id ASC', [ticket.id]).map(messageOut),
    },
  });
});

export default router;
