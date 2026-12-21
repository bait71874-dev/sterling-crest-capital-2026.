import express from 'express';
import { z } from 'zod';
import { all, get, run, now, tx } from '../db.js';
import {
  SESSION_COOKIE,
  createSession,
  destroySession,
  destroyAllSessionsFor,
  hashPassword,
  hashToken,
  newToken,
  rateLimit,
  requireAdmin,
  requireCustomer,
  verifyPassword,
} from '../auth.js';
import { logActivity, logAudit } from '../audit.js';
import { DEMO_ACCOUNTS } from '../db.js';

const router = express.Router();

/** Email delivery is not connected in this environment; verification/reset links are surfaced in-app when DEMO_MODE is on. */
export const DEMO_MODE = process.env.DEMO_MODE !== '0';
const DUMMY_HASH = hashPassword('timing-equalisation-placeholder');

const emailField = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));
const passwordField = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password is too long.')
  .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), 'Password must include letters and numbers.');

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
    email: emailField,
    phone: z
      .string()
      .trim()
      .min(6, 'Enter a valid phone number.')
      .max(30)
      .regex(/^[0-9+()\-.\s]+$/, 'Phone number contains invalid characters.'),
    country: z.string().trim().min(2, 'Select your country of residence.').max(80),
    password: passwordField,
    passwordConfirm: z.string(),
  })
  .refine((d) => d.password === d.passwordConfirm, { message: 'Passwords do not match.', path: ['passwordConfirm'] });

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Enter your password.').max(200),
});

function firstIssue(err) {
  const issue = err.issues && err.issues[0];
  return issue ? issue.message : 'Invalid request.';
}

function baseUrl(req) {
  const proto = String(req.get('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim();
  return `${proto}://${req.get('host')}`;
}

function issueToken(customerId, type, ttlMinutes) {
  const token = newToken();
  run('INSERT INTO auth_tokens (customer_id, token_hash, type, expires_at, created_at) VALUES (?,?,?,?,?)', [
    customerId,
    hashToken(token),
    type,
    new Date(Date.now() + ttlMinutes * 60000).toISOString(),
    now(),
  ]);
  return token;
}

function consumeToken(token, type) {
  const row = get('SELECT * FROM auth_tokens WHERE token_hash = ? AND type = ? ORDER BY id DESC LIMIT 1', [
    hashToken(token),
    type,
  ]);
  if (!row) return null;
  if (row.used_at) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  return row;
}

// ---- Registration -----------------------------------------------------------
router.post('/register', rateLimit({ windowMs: 60 * 60 * 1000, max: 30, keyPrefix: 'register' }), (req, res) => {
  const parsed = registerSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: firstIssue(parsed.error) });
  const { fullName, email, phone, country, password } = parsed.data;

  const existing = get('SELECT id FROM customers WHERE email = ?', [email]);
  const existingAdmin = get('SELECT id FROM admins WHERE email = ?', [email]);
  if (existing || existingAdmin) {
    return res.status(409).json({ error: 'An account with this email address already exists.' });
  }

  const t = now();
  const customerId = tx(() => {
    const id = run(
      `INSERT INTO customers (full_name, email, phone, country, password_hash, status, email_verified, balance_usd_minor, display_currency, is_demo, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [fullName, email, phone, country, hashPassword(password), 'pending_verification', 0, 0, 'USD', 0, t, t],
    ).lastId;
    logActivity(id, 'customer', id, 'Account registered', 'Awaiting email verification');
    return id;
  });

  const token = issueToken(customerId, 'verify_email', 24 * 60);
  const url = `${baseUrl(req)}/#/verify-email?token=${token}`;
  res.status(201).json({
    message: 'Account created. Please verify your email address to activate your portal.',
    email,
    verification: {
      required: true,
      emailSent: false,
      link: DEMO_MODE ? url : null,
      token: DEMO_MODE ? token : null,
      note: DEMO_MODE
        ? 'Email delivery is not connected in this demonstration environment. Use this verification link to activate the account.'
        : 'Check your inbox for the verification link.',
    },
  });
});

router.post('/verify-email', rateLimit({ windowMs: 15 * 60 * 1000, max: 30, keyPrefix: 'verify' }), (req, res) => {
  const token = String((req.body || {}).token || '').trim();
  if (!token) return res.status(400).json({ error: 'Verification token is required.' });
  const row = consumeToken(token, 'verify_email');
  if (!row) return res.status(400).json({ error: 'This verification link is invalid or has expired.' });
  const customer = get('SELECT * FROM customers WHERE id = ?', [row.customer_id]);
  if (!customer) return res.status(400).json({ error: 'Account not found.' });

  tx(() => {
    run("UPDATE auth_tokens SET used_at = ? WHERE id = ?", [now(), row.id]);
    run("UPDATE customers SET email_verified = 1, status = CASE WHEN status = 'pending_verification' THEN 'active' ELSE status END, updated_at = ? WHERE id = ?", [
      now(),
      customer.id,
    ]);
    logActivity(customer.id, 'customer', customer.id, 'Email verified', customer.email);
  });

  if (customer.status === 'suspended') {
    return res.json({ message: 'Email verified, but this account is suspended. Contact the support desk.', user: null });
  }
  createSession(req, res, customer.id, 'customer');
  res.json({
    message: 'Email address verified. Welcome to your portal.',
    user: { id: customer.id, role: 'customer', fullName: customer.full_name, email: customer.email },
  });
});

router.post('/resend-verification', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, keyPrefix: 'resend' }), (req, res) => {
  const parsed = z.object({ email: emailField }).safeParse(req.body || {});
  const generic = {
    message: 'If an unverified account exists for that email address, a new verification link has been issued.',
    verification: { emailSent: false, link: null, token: null },
  };
  if (!parsed.success) return res.status(400).json({ error: firstIssue(parsed.error) });
  const customer = get('SELECT * FROM customers WHERE email = ?', [parsed.data.email]);
  if (!customer || customer.email_verified) return res.json(generic);
  const token = issueToken(customer.id, 'verify_email', 24 * 60);
  if (DEMO_MODE) {
    generic.verification = {
      emailSent: false,
      link: `${baseUrl(req)}/#/verify-email?token=${token}`,
      token,
      note: 'Email delivery is not connected in this demonstration environment. Use this link instead.',
    };
  }
  res.json(generic);
});

// ---- Login / logout ---------------------------------------------------------
router.post('/login', rateLimit({ windowMs: 10 * 60 * 1000, max: 25, keyPrefix: 'login' }), (req, res) => {
  const parsed = loginSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: firstIssue(parsed.error) });
  const { email, password } = parsed.data;

  const admin = get('SELECT * FROM admins WHERE email = ?', [email]);
  if (admin) {
    if (!verifyPassword(password, admin.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    createSession(req, res, admin.id, 'admin');
    logAudit({ id: admin.id, email: admin.email }, 'Administrator signed in', 'admin', admin.id);
    return res.json({
      user: { id: admin.id, role: 'admin', adminRole: admin.role, fullName: admin.full_name, email: admin.email },
    });
  }

  const customer = get('SELECT * FROM customers WHERE email = ?', [email]);
  if (!customer || !verifyPassword(password, customer.password_hash)) {
    if (!customer) verifyPassword(password, DUMMY_HASH);
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (customer.status === 'pending_verification') {
    return res.status(403).json({
      error: 'Please verify your email address before signing in.',
      code: 'unverified',
    });
  }
  if (customer.status === 'suspended') {
    return res.status(403).json({ error: 'This account is suspended. Please contact the support desk.', code: 'suspended' });
  }
  createSession(req, res, customer.id, 'customer');
  logActivity(customer.id, 'customer', customer.id, 'Signed in', 'Session started');
  res.json({
    user: {
      id: customer.id,
      role: 'customer',
      fullName: customer.full_name,
      email: customer.email,
      status: customer.status,
      displayCurrency: customer.display_currency,
    },
  });
});

router.post('/logout', (req, res) => {
  if (req.user && req.user.role === 'customer') {
    logActivity(req.user.id, 'customer', req.user.id, 'Signed out', 'Session ended');
  }
  destroySession(req, res);
  res.json({ message: 'Signed out.' });
});

router.get('/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not signed in.' });
  const out = { ...req.user };
  delete out.sessionId;
  if (req.user.role === 'customer') {
    const c = get('SELECT balance_usd_minor, phone, country FROM customers WHERE id = ?', [req.user.id]);
    out.balanceUsdMinor = c ? c.balance_usd_minor : 0;
    out.phone = c ? c.phone : '';
    out.country = c ? c.country : '';
    const unread = get('SELECT COUNT(*) AS c FROM notifications WHERE customer_id = ? AND is_read = 0', [req.user.id]);
    out.unreadNotifications = unread ? Number(unread.c) : 0;
  }
  res.json({ user: out, demoMode: DEMO_MODE });
});

// ---- Password reset ---------------------------------------------------------
router.post('/forgot-password', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, keyPrefix: 'forgot' }), (req, res) => {
  const parsed = z.object({ email: emailField }).safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: firstIssue(parsed.error) });
  const generic = {
    message: 'If an account exists for that email address, password reset instructions have been issued.',
    reset: { emailSent: false, link: null, token: null },
  };
  const customer = get('SELECT * FROM customers WHERE email = ?', [parsed.data.email]);
  if (!customer) return res.json(generic);
  const token = issueToken(customer.id, 'password_reset', 60);
  logActivity(customer.id, 'customer', customer.id, 'Password reset requested', 'Reset link issued');
  if (DEMO_MODE) {
    generic.reset = {
      emailSent: false,
      link: `${baseUrl(req)}/#/reset-password?token=${token}`,
      token,
      note: 'Email delivery is not connected in this demonstration environment. Use this link to reset your password.',
    };
  }
  res.json(generic);
});

router.post('/reset-password', rateLimit({ windowMs: 15 * 60 * 1000, max: 20, keyPrefix: 'reset' }), (req, res) => {
  const parsed = z
    .object({ token: z.string().min(10), password: passwordField, passwordConfirm: z.string() })
    .refine((d) => d.password === d.passwordConfirm, { message: 'Passwords do not match.', path: ['passwordConfirm'] })
    .safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: firstIssue(parsed.error) });
  const row = consumeToken(parsed.data.token, 'password_reset');
  if (!row) return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
  const customer = get('SELECT * FROM customers WHERE id = ?', [row.customer_id]);
  if (!customer) return res.status(400).json({ error: 'Account not found.' });
  if (customer.status === 'suspended') {
    return res.status(403).json({ error: 'This account is suspended. Please contact the support desk.' });
  }

  tx(() => {
    run('UPDATE customers SET password_hash = ?, updated_at = ? WHERE id = ?', [hashPassword(parsed.data.password), now(), customer.id]);
    run('UPDATE auth_tokens SET used_at = ? WHERE id = ?', [now(), row.id]);
    logActivity(customer.id, 'customer', customer.id, 'Password reset completed', 'Password changed via reset link');
  });
  destroyAllSessionsFor(customer.id, 'customer');
  if (customer.status === 'active') createSession(req, res, customer.id, 'customer');
  res.json({
    message: 'Password updated. You can now access your portal.',
    user: customer.status === 'active' ? { id: customer.id, role: 'customer', fullName: customer.full_name, email: customer.email } : null,
  });
});

// ---- Change password (signed in) -------------------------------------------
router.post('/change-password', requireCustomer, (req, res) => {
  const parsed = z
    .object({ currentPassword: z.string().min(1), newPassword: passwordField, confirmPassword: z.string() })
    .refine((d) => d.newPassword === d.confirmPassword, { message: 'New passwords do not match.', path: ['confirmPassword'] })
    .safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: firstIssue(parsed.error) });
  const c = get('SELECT * FROM customers WHERE id = ?', [req.user.id]);
  if (!c || !verifyPassword(parsed.data.currentPassword, c.password_hash)) {
    return res.status(400).json({ error: 'Your current password is incorrect.' });
  }
  run('UPDATE customers SET password_hash = ?, updated_at = ? WHERE id = ?', [hashPassword(parsed.data.newPassword), now(), c.id]);
  destroyAllSessionsFor(c.id, 'customer', req.user.sessionId);
  logActivity(c.id, 'customer', c.id, 'Password changed', 'Password updated from portal');
  res.json({ message: 'Password updated. Other sessions have been signed out.' });
});

export default router;
