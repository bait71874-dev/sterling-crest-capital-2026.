import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import initSqlJs from 'sql.js';
import bcrypt from 'bcryptjs';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
export const DB_FILE = process.env.DB_FILE || path.join(DATA_DIR, 'sterling.sqlite');

/** Demo credentials that are seeded on first boot. Clearly marked as demonstration access. */
export const DEMO_ACCOUNTS = {
  admin: { email: 'admin@sterlingcrestcapital.example', password: 'SterlingAdmin2026!' },
  customer: { email: 'demo.investor@sterlingcrestcapital.example', password: 'DemoInvestor2026!' },
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  country TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_verification',
  email_verified INTEGER NOT NULL DEFAULT 0,
  balance_usd_minor INTEGER NOT NULL DEFAULT 0,
  display_currency TEXT NOT NULL DEFAULT 'USD',
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'super_admin',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT
);
CREATE TABLE IF NOT EXISTS auth_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS investment_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  tier TEXT NOT NULL,
  min_amount_usd_minor INTEGER NOT NULL,
  max_amount_usd_minor INTEGER NOT NULL,
  duration_days INTEGER NOT NULL,
  description TEXT NOT NULL,
  benefits_json TEXT NOT NULL DEFAULT '[]',
  risk_info TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS investment_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL,
  plan_id INTEGER NOT NULL,
  plan_name TEXT NOT NULL,
  amount_usd_minor INTEGER NOT NULL,
  display_currency TEXT NOT NULL DEFAULT 'USD',
  display_amount_minor INTEGER NOT NULL,
  duration_days INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT,
  admin_note TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT,
  start_at TEXT,
  maturity_at TEXT
);
CREATE TABLE IF NOT EXISTS deposit_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL,
  amount_usd_minor INTEGER NOT NULL,
  display_currency TEXT NOT NULL DEFAULT 'USD',
  display_amount_minor INTEGER NOT NULL,
  method TEXT NOT NULL,
  external_reference TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_note TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT
);
CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL,
  amount_usd_minor INTEGER NOT NULL,
  display_currency TEXT NOT NULL DEFAULT 'USD',
  display_amount_minor INTEGER NOT NULL,
  method TEXT NOT NULL,
  destination TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_note TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT
);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  amount_usd_minor INTEGER NOT NULL,
  display_currency TEXT NOT NULL DEFAULT 'USD',
  display_amount_minor INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  method TEXT,
  note TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  processed_at TEXT,
  processed_by TEXT
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'account',
  is_read INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 1,
  created_by TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS support_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  customer_id INTEGER,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS support_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL,
  sender_role TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER,
  actor_role TEXT NOT NULL,
  actor_id INTEGER,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_type TEXT NOT NULL,
  actor_id INTEGER,
  actor_email TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id INTEGER,
  before_json TEXT,
  after_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_customer ON transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_notif_customer ON notifications(customer_id);
CREATE INDEX IF NOT EXISTS idx_activity_customer ON activity_log(customer_id);
`;

let db = null;
let inTransaction = false;

function persist() {
  if (DB_FILE === ':memory:' || !db) return;
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, Buffer.from(db.export()));
}

function clean(params) {
  return (params || []).map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p;
  });
}

export function all(sql, params = []) {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(clean(params));
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    return rows;
  } finally {
    stmt.free();
  }
}

export function get(sql, params = []) {
  return all(sql, params)[0] || null;
}

export function run(sql, params = []) {
  db.run(sql, clean(params));
  const idRow = get('SELECT last_insert_rowid() AS id');
  const result = { lastId: idRow ? Number(idRow.id) : null, changes: db.getRowsModified() };
  if (!inTransaction) persist();
  return result;
}

export function tx(fn) {
  db.run('BEGIN IMMEDIATE');
  inTransaction = true;
  try {
    const result = fn();
    db.run('COMMIT');
    inTransaction = false;
    persist();
    return result;
  } catch (err) {
    inTransaction = false;
    try {
      db.run('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw err;
  }
}

export function now() {
  return new Date().toISOString();
}

export function daysFromNow(days, from = new Date()) {
  return new Date(from.getTime() + days * 86400000).toISOString();
}

export async function initDb() {
  const wasmDir = path.dirname(require.resolve('sql.js'));
  const SQL = await initSqlJs({ locateFile: (file) => path.join(wasmDir, file) });
  let existing = null;
  if (DB_FILE !== ':memory:' && fs.existsSync(DB_FILE)) {
    try {
      existing = fs.readFileSync(DB_FILE);
    } catch {
      existing = null;
    }
  }
  db = existing ? new SQL.Database(existing) : new SQL.Database();
  db.exec(SCHEMA);
  const hasAdmin = get('SELECT COUNT(*) AS c FROM admins');
  if (!hasAdmin || Number(hasAdmin.c) === 0) await seed();
  persist();
  return db;
}

function ref(prefix, n) {
  return `${prefix}-${String(100000 + n)}`;
}

async function seed() {
  const t = new Date();
  const iso = (offsetDays = 0) => new Date(t.getTime() - offsetDays * 86400000).toISOString();
  const hash = (pw) => bcrypt.hashSync(pw, 10);

  const adminId = run(
    'INSERT INTO admins (full_name, email, password_hash, role, created_at) VALUES (?,?,?,?,?)',
    ['Eleanor Whitfield', DEMO_ACCOUNTS.admin.email, hash(DEMO_ACCOUNTS.admin.password), 'super_admin', iso(120)],
  ).lastId;

  // Demo customers
  const demoHash = hash(DEMO_ACCOUNTS.customer.password);
  const c1 = run(
    `INSERT INTO customers (full_name, email, phone, country, password_hash, status, email_verified, balance_usd_minor, display_currency, is_demo, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    ['James Ashford', DEMO_ACCOUNTS.customer.email, '+44 20 7946 0182', 'United Kingdom', demoHash, 'active', 1, 1250000, 'USD', 1, iso(75), iso(1)],
  ).lastId;
  const c2 = run(
    `INSERT INTO customers (full_name, email, phone, country, password_hash, status, email_verified, balance_usd_minor, display_currency, is_demo, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    ['Amara Okonkwo', 'amara.okonkwo@example.com', '+234 802 555 0143', 'Nigeria', demoHash, 'active', 1, 540000, 'NGN', 1, iso(38), iso(4)],
  ).lastId;
  const c3 = run(
    `INSERT INTO customers (full_name, email, phone, country, password_hash, status, email_verified, balance_usd_minor, display_currency, is_demo, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    ['Lucas Meyer', 'lucas.meyer@example.com', '+49 30 5550 1120', 'Germany', demoHash, 'suspended', 1, 0, 'EUR', 1, iso(21), iso(3)],
  ).lastId;

  // Proposed demonstration plans
  const plans = [
    {
      name: 'Minimum Plan',
      code: 'SCC-MIN',
      tier: 'Entry',
      min: 20000,
      max: 200000,
      days: 90,
      description:
        'An introductory demonstration plan for clients exploring how a diversified model portfolio is structured on the Sterling Crest Capital platform.',
      benefits: [
        'Illustrative 90-day review cycle',
        'Access to the client portal and activity records',
        'Quarterly portfolio commentary (demonstration)',
        'Standard support desk response',
      ],
      risk: 'Capital at risk under any investment scenario. Illustrative figures only — no return is promised or implied, and demonstration balances do not represent real money.',
    },
    {
      name: 'Maximum Plan',
      code: 'SCC-MAX',
      tier: 'Core',
      min: 200000,
      max: 1000000,
      days: 180,
      description:
        'A mid-tier demonstration plan designed for clients who wish to compare a longer review cycle with a broader illustrative allocation across asset classes.',
      benefits: [
        'Illustrative 180-day review cycle',
        'Priority support desk routing',
        'Detailed statement of demonstration holdings',
        'Dedicated relationship contact (demonstration)',
      ],
      risk: 'Capital at risk. Demonstration projections are not forecasts, are not guaranteed and may not reflect the outcome of any real portfolio.',
    },
    {
      name: 'Premium Plan',
      code: 'SCC-PRM',
      tier: 'Premium',
      min: 1000000,
      max: 5000000,
      days: 365,
      description:
        'A flagship demonstration plan for clients considering a full-year engagement with a structured, multi-asset illustrative mandate and enhanced reporting.',
      benefits: [
        'Illustrative 365-day engagement',
        'Enhanced reporting and annual review summary',
        'Priority relationship support',
        'Early access to new demonstration mandates',
      ],
      risk: 'Higher-tier demonstration tier carries the same fundamental risk: capital at risk. No performance, income or repayment is promised.',
    },
  ];
  const planIds = [];
  for (let i = 0; i < plans.length; i++) {
    const p = plans[i];
    planIds.push(
      run(
        `INSERT INTO investment_plans (name, code, tier, min_amount_usd_minor, max_amount_usd_minor, duration_days, description, benefits_json, risk_info, status, sort_order, is_demo, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [p.name, p.code, p.tier, p.min, p.max, p.days, p.description, JSON.stringify(p.benefits), p.risk, 'active', i + 1, 1, iso(60), iso(60)],
      ).lastId,
    );
  }

  // Announcements
  run('INSERT INTO announcements (title, body, is_public, created_by, created_at) VALUES (?,?,?,?,?)', [
    'Demonstration environment now live',
    'Sterling Crest Capital is operating a demonstration environment. Investment plans, balances and transactions shown in the portal are illustrative sample data and do not represent real money or an offer of financial services.',
    1,
    DEMO_ACCOUNTS.admin.email,
    iso(6),
  ]);
  run('INSERT INTO announcements (title, body, is_public, created_by, created_at) VALUES (?,?,?,?,?)', [
    'Portal maintenance window',
    'A short scheduled maintenance window is planned for this weekend. Demonstration records will remain available and no action is required from clients.',
    1,
    DEMO_ACCOUNTS.admin.email,
    iso(2),
  ]);

  // Transactions for demo customer 1
  const txRows = [
    ['TX-100101', c1, 'deposit', 2000000, 'USD', 2000000, 'completed', 'Bank transfer', 'Demonstration funding (sample record)', iso(70)],
    ['TX-100102', c1, 'investment', -500000, 'USD', -500000, 'completed', 'Internal allocation', 'Allocation to Maximum Plan (demonstration)', iso(62)],
    ['TX-100103', c1, 'deposit', 500000, 'USD', 500000, 'completed', 'Bank transfer', 'Demonstration funding (sample record)', iso(30)],
    ['TX-100104', c1, 'withdrawal', -100000, 'USD', -100000, 'completed', 'Bank transfer', 'Demonstration withdrawal (sample record)', iso(18)],
    ['TX-100105', c1, 'adjustment', -150000, 'USD', -150000, 'completed', 'Administrative correction', 'Corrected duplicate demonstration entry', iso(9)],
  ];
  for (const r of txRows) {
    run(
      `INSERT INTO transactions (reference, customer_id, type, amount_usd_minor, display_currency, display_amount_minor, status, method, note, is_demo, created_at, processed_at, processed_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], 1, r[9], r[9], 'system'],
    );
  }

  // Demo transactions for customer 2
  run(
    `INSERT INTO transactions (reference, customer_id, type, amount_usd_minor, display_currency, display_amount_minor, status, method, note, is_demo, created_at, processed_at, processed_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ['TX-100201', c2, 'deposit', 600000, 'NGN', 600000, 'completed', 'Bank transfer', 'Demonstration funding (sample record)', 1, iso(35), iso(35), 'system'],
  );

  // Active investment application for c1 (Maximum plan)
  run(
    `INSERT INTO investment_applications (reference, customer_id, plan_id, plan_name, amount_usd_minor, display_currency, display_amount_minor, duration_days, status, note, is_demo, created_at, reviewed_at, reviewed_by, start_at, maturity_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ['INV-200101', c1, planIds[1], 'Maximum Plan', 500000, 'USD', 500000, 180, 'active', 'Demonstration allocation', 1, iso(62), iso(62), DEMO_ACCOUNTS.admin.email, iso(62), daysFromNow(118)],
  );
  // Pending application for c1
  run(
    `INSERT INTO investment_applications (reference, customer_id, plan_id, plan_name, amount_usd_minor, display_currency, display_amount_minor, duration_days, status, note, is_demo, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ['INV-200102', c1, planIds[2], 'Premium Plan', 1000000, 'USD', 1000000, 365, 'pending', 'Demonstration application awaiting review', 1, iso(1)],
  );
  // Active investment for c2 (Minimum plan)
  run(
    `INSERT INTO investment_applications (reference, customer_id, plan_id, plan_name, amount_usd_minor, display_currency, display_amount_minor, duration_days, status, note, is_demo, created_at, reviewed_at, reviewed_by, start_at, maturity_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ['INV-200201', c2, planIds[0], 'Minimum Plan', 100000, 'NGN', 100000, 90, 'active', 'Demonstration allocation', 1, iso(30), iso(30), DEMO_ACCOUNTS.admin.email, iso(30), daysFromNow(60)],
  );

  // Deposit request pending for c1
  run(
    `INSERT INTO deposit_requests (reference, customer_id, amount_usd_minor, display_currency, display_amount_minor, method, external_reference, note, status, is_demo, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ['DEP-300101', c1, 200000, 'USD', 200000, 'Bank transfer', 'DEMO-REF-88213', 'Demonstration deposit request awaiting review', 'pending', 1, iso(1)],
  );
  // Withdrawal request pending for c1
  run(
    `INSERT INTO withdrawal_requests (reference, customer_id, amount_usd_minor, display_currency, display_amount_minor, method, destination, note, status, is_demo, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ['WDR-400101', c1, 150000, 'USD', 150000, 'Bank transfer', 'Demo account ending 4417', 'Demonstration withdrawal request', 'pending', 1, iso(0.5)],
  );
  // Completed withdrawal request for c1
  run(
    `INSERT INTO withdrawal_requests (reference, customer_id, amount_usd_minor, display_currency, display_amount_minor, method, destination, note, status, admin_note, is_demo, created_at, reviewed_at, reviewed_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ['WDR-400102', c1, 100000, 'USD', 100000, 'Bank transfer', 'Demo account ending 4417', 'Demonstration withdrawal (sample record)', 'approved', 'Processed in demonstration environment', 1, iso(18), iso(18), DEMO_ACCOUNTS.admin.email],
  );

  // Notifications
  const notifs = [
    [c1, 'Welcome to Sterling Crest Capital', 'Your demonstration portal is ready. Explore the plans and sample records at your own pace.', 'account', 1, iso(70)],
    [c1, 'Demonstration deposit request received', 'Your demonstration deposit request DEP-300101 is awaiting administrator review.', 'transaction', 0, iso(1)],
    [c1, 'Investment application under review', 'Your application INV-200102 for the Premium Plan has been received and is pending review.', 'investment', 0, iso(1)],
    [c2, 'Welcome to Sterling Crest Capital', 'Your demonstration portal is ready.', 'account', 1, iso(38)],
    [c3, 'Account temporarily suspended', 'Your demonstration account has been suspended pending verification. Contact the support desk.', 'account', 0, iso(3)],
  ];
  for (const n of notifs) {
    run('INSERT INTO notifications (customer_id, title, body, category, is_read, created_by, created_at) VALUES (?,?,?,?,?,?,?)', [
      n[0], n[1], n[2], n[3], n[4], DEMO_ACCOUNTS.admin.email, n[5],
    ]);
  }

  // Support ticket with messages
  const ticketId = run(
    'INSERT INTO support_tickets (reference, customer_id, name, email, subject, category, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
    ['SUP-500101', c1, 'James Ashford', DEMO_ACCOUNTS.customer.email, 'Understanding my demonstration statement', 'account', 'answered', iso(5), iso(4)],
  ).lastId;
  run('INSERT INTO support_messages (ticket_id, sender_role, sender_name, body, created_at) VALUES (?,?,?,?,?)', [
    ticketId, 'customer', 'James Ashford', 'Could you confirm how the demonstration allocation on my statement is recorded?', iso(5),
  ]);
  run('INSERT INTO support_messages (ticket_id, sender_role, sender_name, body, created_at) VALUES (?,?,?,?,?)', [
    ticketId, 'admin', 'Client Services', 'Thank you for your message. Demonstration allocations are sample records only and do not reflect real money. Our team can walk you through each line of the statement.', iso(4),
  ]);

  // Activity log
  const acts = [
    [c1, 'customer', c1, 'Account registered', 'Demonstration account created', iso(75)],
    [c1, 'customer', c1, 'Email verified', 'Email address verified', iso(75)],
    [c1, 'customer', c1, 'Signed in', 'Session started', iso(2)],
    [c1, 'customer', c1, 'Investment application submitted', 'INV-200102 — Premium Plan', iso(1)],
    [c1, 'customer', c1, 'Deposit request submitted', 'DEP-300101 — awaiting review', iso(1)],
    [c2, 'customer', c2, 'Account registered', 'Demonstration account created', iso(38)],
    [c3, 'admin', adminId, 'Account suspended', 'Suspended pending verification (demonstration)', iso(3)],
  ];
  for (const a of acts) {
    run('INSERT INTO activity_log (customer_id, actor_role, actor_id, action, detail, created_at) VALUES (?,?,?,?,?,?)', a);
  }

  // Audit log
  run(
    `INSERT INTO audit_log (actor_type, actor_id, actor_email, action, entity_type, entity_id, before_json, after_json, created_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    ['admin', adminId, DEMO_ACCOUNTS.admin.email, 'Seed demonstration environment', 'system', 0, null, JSON.stringify({ plans: 3, customers: 3 }), iso(0)],
  );
  run(
    `INSERT INTO audit_log (actor_type, actor_id, actor_email, action, entity_type, entity_id, before_json, after_json, created_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    ['admin', adminId, DEMO_ACCOUNTS.admin.email, 'Customer status changed', 'customer', c3, JSON.stringify({ status: 'active' }), JSON.stringify({ status: 'suspended', reason: 'Demonstration verification hold' }), iso(3)],
  );
}
