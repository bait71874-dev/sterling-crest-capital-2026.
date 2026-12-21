import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { get, run, now } from './db.js';

export const SESSION_COOKIE = 'scc_session';
const SESSION_DAYS = 7;

export function newToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function hashPassword(password) {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password, hash) {
  try {
    return bcrypt.compareSync(password, hash);
  } catch {
    return false;
  }
}

function isSecureRequest(req) {
  const proto = String(req.get('x-forwarded-proto') || '').split(',')[0].trim();
  return req.secure || proto === 'https' || process.env.COOKIE_SECURE === '1';
}

export function createSession(req, res, userId, role) {
  const token = newToken();
  const id = hashToken(token);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  run('INSERT INTO sessions (id, user_id, role, created_at, expires_at, ip, user_agent) VALUES (?,?,?,?,?,?,?)', [
    id,
    userId,
    role,
    now(),
    expires.toISOString(),
    req.ip || null,
    String(req.get('user-agent') || '').slice(0, 250),
  ]);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    maxAge: SESSION_DAYS * 86400000,
    path: '/',
  });
  return id;
}

export function destroySession(req, res) {
  const token = req.cookies ? req.cookies[SESSION_COOKIE] : null;
  if (token) run('DELETE FROM sessions WHERE id = ?', [hashToken(token)]);
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

export function destroyAllSessionsFor(userId, role, exceptId = null) {
  if (exceptId) run('DELETE FROM sessions WHERE user_id = ? AND role = ? AND id <> ?', [userId, role, exceptId]);
  else run('DELETE FROM sessions WHERE user_id = ? AND role = ?', [userId, role]);
}

/** Resolve the signed-in principal from the session cookie, or null. */
export function resolveUser(req) {
  const token = req.cookies ? req.cookies[SESSION_COOKIE] : null;
  if (!token) return null;
  const id = hashToken(token);
  const session = get('SELECT * FROM sessions WHERE id = ?', [id]);
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    run('DELETE FROM sessions WHERE id = ?', [id]);
    return null;
  }
  if (session.role === 'admin') {
    const admin = get('SELECT id, full_name, email, role FROM admins WHERE id = ?', [session.user_id]);
    if (!admin) return null;
    return {
      id: admin.id,
      role: 'admin',
      adminRole: admin.role,
      fullName: admin.full_name,
      email: admin.email,
      sessionId: id,
    };
  }
  const c = get('SELECT * FROM customers WHERE id = ?', [session.user_id]);
  if (!c) return null;
  return {
    id: c.id,
    role: 'customer',
    fullName: c.full_name,
    email: c.email,
    status: c.status,
    emailVerified: !!c.email_verified,
    displayCurrency: c.display_currency,
    sessionId: id,
  };
}

export function attachUser(req, _res, next) {
  req.user = resolveUser(req);
  next();
}

export function requireCustomer(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required.', code: 'unauthenticated' });
  if (req.user.role !== 'customer') return res.status(403).json({ error: 'Customer account required.', code: 'forbidden' });
  if (req.user.status === 'suspended') {
    return res.status(403).json({ error: 'Your account is suspended. Please contact the support desk.', code: 'suspended' });
  }
  if (req.user.status !== 'active') {
    return res.status(403).json({ error: 'Please verify your email address to continue.', code: 'unverified' });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required.', code: 'unauthenticated' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.', code: 'forbidden' });
  next();
}

/** Simple fixed-window rate limiter (in-memory). */
export function rateLimit({ windowMs, max, keyPrefix = 'rl' }) {
  const hits = new Map();
  return (req, res, next) => {
    const key = `${keyPrefix}:${req.ip || 'unknown'}`;
    const t = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.reset < t) {
      entry = { count: 0, reset: t + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (v.reset < t) hits.delete(k);
    }
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.reset - t) / 1000)));
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }
    next();
  };
}
