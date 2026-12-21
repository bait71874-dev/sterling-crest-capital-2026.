import express from 'express';
import { z } from 'zod';
import { all, get, run, now, tx } from '../db.js';
import { planOut, ticketOut } from '../serialize.js';
import { getRates, CURRENCY_META, SUPPORTED_CURRENCIES } from '../rates.js';
import { rateLimit } from '../auth.js';
import { logActivity } from '../audit.js';

const router = express.Router();

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', time: now() });
});

router.get('/site', (req, res) => {
  res.json({
    company: {
      name: 'Sterling Crest Capital',
      headquarters: 'London, United Kingdom',
      industry: 'Investment and Financial Services',
    },
    demoMode: process.env.DEMO_MODE !== '0',
    integrations: {
      email: { configured: false, label: 'Email delivery not connected' },
      payments: { configured: false, label: 'Payment gateway not connected (demonstration ledger only)' },
      database: { configured: true, label: 'Platform SQL database' },
    },
    currencies: SUPPORTED_CURRENCIES.map((code) => ({ code, ...CURRENCY_META[code] })),
  });
});

router.get('/plans', (_req, res) => {
  const rows = all("SELECT * FROM investment_plans WHERE status = 'active' ORDER BY sort_order ASC, id ASC");
  res.json({ plans: rows.map(planOut), demonstration: true });
});

router.get('/announcements', (_req, res) => {
  const rows = all('SELECT * FROM announcements WHERE is_public = 1 ORDER BY datetime(created_at) DESC LIMIT 12');
  res.json({
    announcements: rows.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      createdAt: r.created_at,
      createdBy: r.created_by,
    })),
  });
});

router.get('/rates', async (req, res) => {
  const rates = await getRates(req.query.refresh === '1');
  res.json({
    ...rates,
    currencies: SUPPORTED_CURRENCIES.map((code) => ({ code, ...CURRENCY_META[code] })),
  });
});

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(120),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.')),
  subject: z.string().trim().min(3, 'Enter a subject.').max(140),
  category: z.enum(['general', 'account', 'investments', 'verification', 'technical']).default('general'),
  message: z.string().trim().min(10, 'Please provide at least 10 characters.').max(4000),
});

router.post('/contact', rateLimit({ windowMs: 15 * 60 * 1000, max: 12, keyPrefix: 'contact' }), (req, res) => {
  const parsed = contactSchema.safeParse(req.body || {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return res.status(400).json({ error: issue ? issue.message : 'Invalid request.' });
  }
  const { name, email, subject, category, message } = parsed.data;
  const customer = req.user && req.user.role === 'customer' ? req.user : null;
  const ref = `SUP-${String(Date.now()).slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
  const t = now();
  const ticketId = tx(() => {
    const id = run(
      'INSERT INTO support_tickets (reference, customer_id, name, email, subject, category, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
      [ref, customer ? customer.id : null, customer ? customer.fullName : name, customer ? customer.email : email, subject, category, 'open', t, t],
    ).lastId;
    run('INSERT INTO support_messages (ticket_id, sender_role, sender_name, body, created_at) VALUES (?,?,?,?,?)', [
      id,
      customer ? 'customer' : 'guest',
      customer ? customer.fullName : name,
      message,
      t,
    ]);
    if (customer) logActivity(customer.id, 'customer', customer.id, 'Support request submitted', `${ref} — ${subject}`);
    return id;
  });
  const ticket = get('SELECT * FROM support_tickets WHERE id = ?', [ticketId]);
  res.status(201).json({
    message: 'Thank you — your message has been logged with the client services desk.',
    ticket: ticketOut(ticket),
  });
});

export default router;
