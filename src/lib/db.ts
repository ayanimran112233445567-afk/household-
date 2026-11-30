import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { DEFAULT_CURRENCY, DEFAULT_MONTHLY_BUDGET, getTodayISO } from './constants';

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'homeledger-data')
  : path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'family-expenses.sqlite');

const DEMO_DATA_VERSION = 'v3-luxury-pkr-2yr';

type GlobalWithDb = typeof globalThis & {
  __homeLedgerSqlPromise?: Promise<SqlJsStatic>;
  __homeLedgerDbPromise?: Promise<Database>;
};

const g = globalThis as GlobalWithDb;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `HOME-${code}`;
}

async function getSqlJs(): Promise<SqlJsStatic> {
  if (!g.__homeLedgerSqlPromise) {
    g.__homeLedgerSqlPromise = initSqlJs({
      locateFile: (file: string) =>
        path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', file),
    });
  }
  return g.__homeLedgerSqlPromise;
}

function initializeSchema(db: Database) {
  db.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS families (
      family_id TEXT PRIMARY KEY,
      family_name TEXT NOT NULL,
      monthly_budget REAL NOT NULL DEFAULT ${DEFAULT_MONTHLY_BUDGET},
      currency TEXT NOT NULL DEFAULT '${DEFAULT_CURRENCY}',
      invite_code TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      user_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      auth_provider TEXT NOT NULL DEFAULT 'email',
      role TEXT NOT NULL DEFAULT 'Member',
      family_id TEXT,
      avatar_color TEXT NOT NULL DEFAULT '#0d9488',
      created_at TEXT NOT NULL,
      FOREIGN KEY (family_id) REFERENCES families(family_id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      expense_id TEXT PRIMARY KEY,
      family_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created_by TEXT NOT NULL,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      expense_date TEXT NOT NULL,
      is_recurring INTEGER NOT NULL DEFAULT 0,
      recurring_parent_id TEXT,
      recurring_month TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (family_id) REFERENCES families(family_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sessions (
      session_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_expenses_family_date ON expenses(family_id, expense_date);
    CREATE INDEX IF NOT EXISTS idx_expenses_family_category ON expenses(family_id, category);
    CREATE INDEX IF NOT EXISTS idx_expenses_family_user ON expenses(family_id, user_id);
    CREATE INDEX IF NOT EXISTS idx_users_family ON users(family_id);
  `);
}

function insertRichPakistaniDemoExpenses(
  db: Database,
  familyId: string,
  adminId: string,
  spouseId: string,
  sonId: string,
  daughterId: string
) {
  const now = new Date();
  const nowIso = now.toISOString();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0..11
  const todayIso = getTodayISO();

  const fmtDate = (y: number, m0: number, d: number) => {
    const maxDay = new Date(y, m0 + 1, 0).getDate();
    const safeDay = Math.max(1, Math.min(d, maxDay));
    return `${y}-${String(m0 + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
  };

  const daysAgo = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  };

  type SeedExpense = {
    userId: string;
    item: string;
    category: string;
    amount: number;
    method: string;
    date: string;
    recurring?: boolean;
  };

  const seeds: SeedExpense[] = [];

  // 1. Automated Recurring Monthly Bills (starting Jan of previous year so all 24 months auto-populate!)
  const prevYear = currentYear - 1;
  seeds.push(
    {
      userId: adminId,
      item: 'Monthly House Rent (DHA / Model Town)',
      category: 'Utilities/Bills',
      amount: 55000,
      method: 'Bank Transfer/Mobile Wallet',
      date: fmtDate(prevYear, 0, 1),
      recurring: true,
    },
    {
      userId: spouseId,
      item: 'StormFiber Internet & Home Wi-Fi',
      category: 'Utilities/Bills',
      amount: 4800,
      method: 'Bank Transfer/Mobile Wallet',
      date: fmtDate(prevYear, 0, 4),
      recurring: true,
    },
    {
      userId: adminId,
      item: 'School & Academy Tuition Fee',
      category: 'Education',
      amount: 22000,
      method: 'Bank Transfer/Mobile Wallet',
      date: fmtDate(prevYear, 0, 7),
      recurring: true,
    },
    {
      userId: spouseId,
      item: 'Household Staff & Security Maintenance',
      category: 'Other',
      amount: 16000,
      method: 'Cash',
      date: fmtDate(prevYear, 0, 10),
      recurring: true,
    }
  );

  // 2. Full Previous Year (12 Months) + Current Year Months before current month
  // Gives complete time-to-time history across 2 calendar years!
  const addMonthlyHistory = (y: number, m0: number, isSummer: boolean) => {
    const wave = ((y * 12 + m0) % 4) * 950;
    const summerElecBoost = isSummer ? 11500 : 0;

    seeds.push(
      {
        userId: spouseId,
        item: 'Imtiaz / Metro Monthly Rashan & Atta',
        category: 'Groceries',
        amount: 22500 + wave,
        method: 'Card',
        date: fmtDate(y, m0, 3),
      },
      {
        userId: adminId,
        item: 'LESCO / K-Electric & SNGPL Gas Bill',
        category: 'Utilities/Bills',
        amount: 14500 + summerElecBoost + (m0 % 3) * 1400,
        method: 'Bank Transfer/Mobile Wallet',
        date: fmtDate(y, m0, 9),
      },
      {
        userId: sonId,
        item: 'PSO Petrol Full Tank & Bike Fuel',
        category: 'Transport/Fuel',
        amount: 9200 + (m0 % 3) * 1100,
        method: 'Card',
        date: fmtDate(y, m0, 12),
      },
      {
        userId: spouseId,
        item: 'Mid-Month Meat, Chicken & Fresh Produce',
        category: 'Groceries',
        amount: 8400 + (m0 % 2) * 1200,
        method: 'Cash',
        date: fmtDate(y, m0, 15),
      },
      {
        userId: daughterId,
        item: 'Family Sunday BBQ & Karahi Dinner',
        category: 'Food & Dining',
        amount: 5800 + (m0 % 3) * 850,
        method: 'Card',
        date: fmtDate(y, m0, 18),
      },
      {
        userId: adminId,
        item: 'Pharmacy, Vitamins & Lab Checkup',
        category: 'Healthcare',
        amount: 3400 + (m0 % 4) * 900,
        method: 'Cash',
        date: fmtDate(y, m0, 21),
      },
      {
        userId: daughterId,
        item: 'Clothing, Shoes & Home Essentials',
        category: 'Shopping',
        amount: 7200 + (m0 % 3) * 2100,
        method: 'Card',
        date: fmtDate(y, m0, 24),
      },
      {
        userId: sonId,
        item: 'University Books, Printouts & Stationery',
        category: 'Education',
        amount: 2800 + (m0 % 2) * 950,
        method: 'Bank Transfer/Mobile Wallet',
        date: fmtDate(y, m0, 26),
      },
      {
        userId: spouseId,
        item: 'End-of-Month Bakery, Dairy & Tea Supplies',
        category: 'Groceries',
        amount: 4600 + (m0 % 3) * 500,
        method: 'Cash',
        date: fmtDate(y, m0, 28),
      }
    );
  };

  // All 12 months of previous year
  for (let m = 0; m < 12; m++) {
    addMonthlyHistory(prevYear, m, m >= 4 && m <= 8);
  }

  // Earlier months of current year
  for (let m = 0; m < currentMonth; m++) {
    addMonthlyHistory(currentYear, m, m >= 4 && m <= 8);
  }

  // 3. Detailed Day-by-Day Entries Across the Last 21 Days (including Today, This Week, Last Week, Current Month!)
  const recentDailyCatalog: Omit<SeedExpense, 'date'>[] = [
    // Day 0 (Today) - 3 entries
    {
      userId: spouseId,
      item: 'Fresh Milk, Dahi & Breakfast Bakery',
      category: 'Groceries',
      amount: 1650,
      method: 'Cash',
    },
    {
      userId: adminId,
      item: 'PSO Hi-Octane Petrol Refill',
      category: 'Transport/Fuel',
      amount: 4500,
      method: 'Card',
    },
    {
      userId: daughterId,
      item: 'Evening Chai, Samosa & Fruit Chaat',
      category: 'Food & Dining',
      amount: 1250,
      method: 'Bank Transfer/Mobile Wallet',
    },
    // Day 1 (Yesterday)
    {
      userId: spouseId,
      item: 'Fresh Sabzi & Fruit Mandi Haul',
      category: 'Groceries',
      amount: 3400,
      method: 'Cash',
    },
    {
      userId: sonId,
      item: 'Indrive / Careem Office Commute',
      category: 'Transport/Fuel',
      amount: 1350,
      method: 'Bank Transfer/Mobile Wallet',
    },
    // Day 2
    {
      userId: adminId,
      item: 'Metro Cash & Carry Weekly Groceries',
      category: 'Groceries',
      amount: 12800,
      method: 'Card',
    },
    {
      userId: daughterId,
      item: 'Dental & Pharmacy Prescription',
      category: 'Healthcare',
      amount: 3850,
      method: 'Card',
    },
    // Day 3
    {
      userId: sonId,
      item: 'Family Mutton Karahi & Garlic Naan',
      category: 'Food & Dining',
      amount: 6200,
      method: 'Card',
    },
    {
      userId: spouseId,
      item: 'Fresh Desi Chicken & Mutton',
      category: 'Groceries',
      amount: 4900,
      method: 'Cash',
    },
    // Day 4
    {
      userId: adminId,
      item: 'Electricity (LESCO) & Gas Utility Bill',
      category: 'Utilities/Bills',
      amount: 16800,
      method: 'Bank Transfer/Mobile Wallet',
    },
    {
      userId: daughterId,
      item: 'Exam Prep Guides & Stationery',
      category: 'Education',
      amount: 3200,
      method: 'Cash',
    },
    // Day 5
    {
      userId: sonId,
      item: 'Car Wash & Engine Oil Top-Up',
      category: 'Transport/Fuel',
      amount: 3600,
      method: 'Cash',
    },
    {
      userId: spouseId,
      item: 'Kitchen Towels, Detergent & Home Care',
      category: 'Shopping',
      amount: 4200,
      method: 'Card',
    },
    // Day 6
    {
      userId: adminId,
      item: 'Family Pizza & Desserts Night',
      category: 'Food & Dining',
      amount: 4850,
      method: 'Card',
    },
    // Day 7
    {
      userId: spouseId,
      item: 'Weekly Fruit, Eggs & Whole Wheat Atta',
      category: 'Groceries',
      amount: 5400,
      method: 'Cash',
    },
    // Day 8
    {
      userId: daughterId,
      item: 'Winter Shawls & Kids Clothing',
      category: 'Shopping',
      amount: 8900,
      method: 'Card',
    },
    // Day 9
    {
      userId: sonId,
      item: 'Bike Petrol & Tire Service',
      category: 'Transport/Fuel',
      amount: 2400,
      method: 'Cash',
    },
    // Day 10
    {
      userId: adminId,
      item: 'Chughtai Lab Blood Test & Medicines',
      category: 'Healthcare',
      amount: 4600,
      method: 'Bank Transfer/Mobile Wallet',
    },
    // Day 11
    {
      userId: spouseId,
      item: 'Cooking Oil, Basmati Rice & Spices',
      category: 'Groceries',
      amount: 9600,
      method: 'Card',
    },
    // Day 12
    {
      userId: daughterId,
      item: 'Online Course Subscription & Notes',
      category: 'Education',
      amount: 3500,
      method: 'Card',
    },
    // Day 13
    {
      userId: sonId,
      item: 'Sunday Halwa Puri Family Breakfast',
      category: 'Food & Dining',
      amount: 2750,
      method: 'Cash',
    },
    // Day 14
    {
      userId: adminId,
      item: 'Mobile Packages (Jazz / Zong Family)',
      category: 'Utilities/Bills',
      amount: 3400,
      method: 'Bank Transfer/Mobile Wallet',
    },
    // Day 15
    {
      userId: spouseId,
      item: 'Dry Fruits, Almonds & Honey Jar',
      category: 'Groceries',
      amount: 4300,
      method: 'Cash',
    },
    // Day 16
    {
      userId: sonId,
      item: 'Petrol Pump Refill (Highway Trip)',
      category: 'Transport/Fuel',
      amount: 5800,
      method: 'Card',
    },
    // Day 18
    {
      userId: daughterId,
      item: 'Home Decor Lamp & Cushion Covers',
      category: 'Shopping',
      amount: 5100,
      method: 'Card',
    },
    // Day 20
    {
      userId: adminId,
      item: 'Water Filter Cartridges & Plumber Visit',
      category: 'Other',
      amount: 3900,
      method: 'Cash',
    },
  ];

  // Map day offsets cleanly so Today has 3 entries, Day 1..6 have 2 each, Day 7..20 have 1 each
  const dayOffsets = [
    0, 0, 0,
    1, 1,
    2, 2,
    3, 3,
    4, 4,
    5, 5,
    6,
    7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20,
  ];

  recentDailyCatalog.forEach((entry, idx) => {
    const offset = dayOffsets[idx] ?? idx;
    const dIso = offset === 0 ? todayIso : daysAgo(offset);
    seeds.push({ ...entry, date: dIso });
  });

  for (const s of seeds) {
    const expId = `exp-${crypto.randomUUID()}`;
    db.run(
      `INSERT INTO expenses (
        expense_id, family_id, user_id, created_by, item_name, category,
        amount, payment_method, expense_date, is_recurring,
        recurring_parent_id, recurring_month, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        expId,
        familyId,
        s.userId,
        s.userId,
        s.item,
        s.category,
        s.amount,
        s.method,
        s.date,
        s.recurring ? 1 : 0,
        null,
        s.recurring ? s.date.slice(0, 7) : null,
        nowIso,
        nowIso,
      ]
    );
  }
}

function seedOrUpgradeDemoHousehold(db: Database) {
  const familyId = 'fam-demo-household';
  const adminId = 'usr-demo-admin';
  const spouseId = 'usr-demo-spouse';
  const sonId = 'usr-demo-sibling';
  const daughterId = 'usr-demo-daughter';

  const currentMeta = queryOneSync<{ value: string }>(
    db,
    `SELECT value FROM app_meta WHERE key = 'demo_version'`
  );

  if (currentMeta?.value === DEMO_DATA_VERSION) {
    return;
  }

  const nowIso = new Date().toISOString();
  const demoPass = hashPassword('demo1234');

  const existingDemo = queryOneSync<{ family_id: string }>(
    db,
    'SELECT family_id FROM families WHERE family_id = ?',
    [familyId]
  );

  if (!existingDemo) {
    db.run(
      `INSERT INTO families (family_id, family_name, monthly_budget, currency, invite_code, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [familyId, 'The Ashraf Family', 220000, 'PKR', 'HOME-DEMO26', nowIso]
    );
  } else {
    db.run(
      `UPDATE families SET family_name = ?, monthly_budget = ?, currency = 'PKR' WHERE family_id = ?`,
      ['The Ashraf Family', 220000, familyId]
    );
  }

  const demoUsers = [
    { id: adminId, name: 'Imran Ashraf', email: 'demo@homeledger.app', role: 'Admin', color: '#0f766e' },
    { id: spouseId, name: 'Amina Ashraf', email: 'omar@homeledger.app', role: 'Admin', color: '#b45309' },
    { id: sonId, name: 'Omar Ashraf', email: 'zara@homeledger.app', role: 'Member', color: '#2563eb' },
    { id: daughterId, name: 'Zara Ashraf', email: 'daughter@homeledger.app', role: 'Member', color: '#7c3aed' },
  ];

  for (const u of demoUsers) {
    const exists = queryOneSync<{ user_id: string }>(
      db,
      'SELECT user_id FROM users WHERE user_id = ?',
      [u.id]
    );
    if (!exists) {
      db.run(
        `INSERT INTO users (user_id, name, email, password_hash, auth_provider, role, family_id, avatar_color, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [u.id, u.name, u.email, demoPass, 'email', u.role, familyId, u.color, nowIso]
      );
    } else {
      db.run(
        `UPDATE users SET name = ?, role = ?, avatar_color = ?, family_id = ? WHERE user_id = ?`,
        [u.name, u.role, u.color, familyId, u.id]
      );
    }
  }

  // Refresh demo household expenses cleanly to the rich 2-year time-to-time dataset
  db.run('DELETE FROM expenses WHERE family_id = ?', [familyId]);
  insertRichPakistaniDemoExpenses(db, familyId, adminId, spouseId, sonId, daughterId);

  db.run(
    `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('demo_version', ?)`,
    [DEMO_DATA_VERSION]
  );
}

export async function getDb(): Promise<Database> {
  if (!g.__homeLedgerDbPromise) {
    g.__homeLedgerDbPromise = (async () => {
      ensureDataDir();
      const SQL = await getSqlJs();
      let db: Database;
      if (fs.existsSync(DB_FILE)) {
        const buffer = fs.readFileSync(DB_FILE);
        db = new SQL.Database(buffer);
      } else {
        db = new SQL.Database();
      }
      initializeSchema(db);
      seedOrUpgradeDemoHousehold(db);
      persistDb(db);
      return db;
    })();
  }
  return g.__homeLedgerDbPromise;
}

export function persistDb(db: Database) {
  ensureDataDir();
  const data = db.export();
  fs.writeFileSync(DB_FILE, Buffer.from(data));
}

function queryAllSync<T>(db: Database, sql: string, params: unknown[] = []): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params as (string | number | null | Uint8Array)[]);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as unknown as T);
  }
  stmt.free();
  return rows;
}

function queryOneSync<T>(
  db: Database,
  sql: string,
  params: unknown[] = []
): T | null {
  const rows = queryAllSync<T>(db, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export async function queryAll<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const db = await getDb();
  return queryAllSync<T>(db, sql, params);
}

export async function queryOne<T>(
  sql: string,
  params: unknown[] = []
): Promise<T | null> {
  const db = await getDb();
  return queryOneSync<T>(db, sql, params);
}

export async function execute(sql: string, params: unknown[] = []): Promise<void> {
  const db = await getDb();
  db.run(sql, params as (string | number | null | Uint8Array)[]);
  persistDb(db);
}

/**
 * Automatically generates monthly occurrences for expenses marked `is_recurring = 1`
 * up through the current calendar month without duplicating existing entries.
 */
export async function syncRecurringExpensesForFamily(familyId: string): Promise<number> {
  const db = await getDb();
  const templates = queryAllSync<{
    expense_id: string;
    family_id: string;
    user_id: string;
    created_by: string;
    item_name: string;
    category: string;
    amount: number;
    payment_method: string;
    expense_date: string;
  }>(
    db,
    `SELECT expense_id, family_id, user_id, created_by, item_name, category, amount, payment_method, expense_date
     FROM expenses
     WHERE family_id = ? AND is_recurring = 1 AND recurring_parent_id IS NULL`,
    [familyId]
  );

  if (templates.length === 0) return 0;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const nowIso = now.toISOString();
  let createdCount = 0;

  for (const tpl of templates) {
    const [startYStr, startMStr, startDStr] = tpl.expense_date.split('-');
    let y = Number(startYStr);
    let m = Number(startMStr);
    const dayOfMonth = Number(startDStr) || 1;

    if (!y || !m) continue;

    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }

    while (y < currentYear || (y === currentYear && m <= currentMonth)) {
      const monthKey = `${y}-${String(m).padStart(2, '0')}`;
      const exists = queryOneSync<{ expense_id: string }>(
        db,
        `SELECT expense_id FROM expenses
         WHERE family_id = ? AND recurring_parent_id = ? AND recurring_month = ?`,
        [familyId, tpl.expense_id, monthKey]
      );

      if (!exists) {
        const lastDay = new Date(y, m, 0).getDate();
        const clampedDay = Math.min(dayOfMonth, lastDay);
        const occDate = `${monthKey}-${String(clampedDay).padStart(2, '0')}`;

        db.run(
          `INSERT INTO expenses (
            expense_id, family_id, user_id, created_by, item_name, category,
            amount, payment_method, expense_date, is_recurring,
            recurring_parent_id, recurring_month, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `exp-${crypto.randomUUID()}`,
            tpl.family_id,
            tpl.user_id,
            tpl.created_by,
            tpl.item_name,
            tpl.category,
            tpl.amount,
            tpl.payment_method,
            occDate,
            1,
            tpl.expense_id,
            monthKey,
            nowIso,
            nowIso,
          ]
        );
        createdCount++;
      }

      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }

  if (createdCount > 0) {
    persistDb(db);
  }

  return createdCount;
}
