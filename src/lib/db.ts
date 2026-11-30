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

function insertDemoExpenses(db: Database, familyId: string, adminId: string, spouseId: string, siblingId: string) {
  const now = new Date();
  const nowIso = now.toISOString();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();

  const fmtDate = (y: number, m0: number, d: number) => {
    const maxDay = new Date(y, m0 + 1, 0).getDate();
    const safeDay = Math.max(1, Math.min(d, maxDay));
    return `${y}-${String(m0 + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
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

  // Recurring monthly Pakistani household bills
  const startMonth = Math.max(0, month - 5);
  seeds.push(
    {
      userId: adminId,
      item: 'Monthly House Rent',
      category: 'Utilities/Bills',
      amount: 45000,
      method: 'Bank Transfer/Mobile Wallet',
      date: fmtDate(year, startMonth, 1),
      recurring: true,
    },
    {
      userId: spouseId,
      item: 'Fiber Internet & Wi-Fi',
      category: 'Utilities/Bills',
      amount: 4500,
      method: 'Bank Transfer/Mobile Wallet',
      date: fmtDate(year, startMonth, 5),
      recurring: true,
    },
    {
      userId: adminId,
      item: 'School Tuition Fee',
      category: 'Education',
      amount: 18000,
      method: 'Bank Transfer/Mobile Wallet',
      date: fmtDate(year, startMonth, 8),
      recurring: true,
    }
  );

  // Historical expenses for earlier months in the current year
  for (let m = 0; m < month; m++) {
    seeds.push(
      {
        userId: adminId,
        item: 'Monthly Rashan & Supermarket Groceries',
        category: 'Groceries',
        amount: 24500 + (m % 3) * 2500,
        method: 'Card',
        date: fmtDate(year, m, 6),
      },
      {
        userId: spouseId,
        item: 'Electricity (WAPDA/LESCO) & Gas Bill',
        category: 'Utilities/Bills',
        amount: 16500 + (m % 4) * 2200,
        method: 'Bank Transfer/Mobile Wallet',
        date: fmtDate(year, m, 12),
      },
      {
        userId: spouseId,
        item: 'Petrol & Bike/Car Fuel',
        category: 'Transport/Fuel',
        amount: 9500 + (m % 2) * 1800,
        method: 'Card',
        date: fmtDate(year, m, 15),
      },
      {
        userId: siblingId,
        item: 'Family Weekend BBQ Dinner',
        category: 'Food & Dining',
        amount: 5400 + (m % 3) * 900,
        method: 'Cash',
        date: fmtDate(year, m, 19),
      },
      {
        userId: adminId,
        item: 'Pharmacy & Medicines',
        category: 'Healthcare',
        amount: 3200 + (m % 2) * 1100,
        method: 'Cash',
        date: fmtDate(year, m, 22),
      },
      {
        userId: siblingId,
        item: 'Home Supplies & Clothing',
        category: 'Shopping',
        amount: 7500 + (m % 4) * 1500,
        method: 'Card',
        date: fmtDate(year, m, 25),
      }
    );
  }

  const todayIso = getTodayISO();
  const daysAgo = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  };

  seeds.push(
    {
      userId: adminId,
      item: 'Fresh Sabzi, Fruit & Milk',
      category: 'Groceries',
      amount: 3250,
      method: 'Cash',
      date: todayIso,
    },
    {
      userId: spouseId,
      item: 'Morning Chai & Bakery Items',
      category: 'Food & Dining',
      amount: 950,
      method: 'Cash',
      date: todayIso,
    },
    {
      userId: siblingId,
      item: 'Commute & Ride-Hailing',
      category: 'Transport/Fuel',
      amount: 1400,
      method: 'Bank Transfer/Mobile Wallet',
      date: daysAgo(1),
    },
    {
      userId: adminId,
      item: 'Weekly Supermarket Rashan',
      category: 'Groceries',
      amount: 11800,
      method: 'Card',
      date: daysAgo(2),
    },
    {
      userId: spouseId,
      item: 'Petrol Pump Full Tank',
      category: 'Transport/Fuel',
      amount: 8500,
      method: 'Card',
      date: daysAgo(3),
    },
    {
      userId: adminId,
      item: 'Electricity & Gas Utility Bill',
      category: 'Utilities/Bills',
      amount: 17400,
      method: 'Bank Transfer/Mobile Wallet',
      date: fmtDate(year, month, Math.min(today, 10)),
    },
    {
      userId: siblingId,
      item: 'Books & Stationery',
      category: 'Education',
      amount: 4200,
      method: 'Cash',
      date: fmtDate(year, month, Math.min(today, 12)),
    },
    {
      userId: spouseId,
      item: 'Clinic Consultation & Pharmacy',
      category: 'Healthcare',
      amount: 4800,
      method: 'Card',
      date: fmtDate(year, month, Math.min(today, 14)),
    },
    {
      userId: siblingId,
      item: 'Family Karahi & Naan Night',
      category: 'Food & Dining',
      amount: 4600,
      method: 'Cash',
      date: daysAgo(4),
    },
    {
      userId: adminId,
      item: 'Kitchen Utensils & Household Items',
      category: 'Shopping',
      amount: 6400,
      method: 'Card',
      date: fmtDate(year, month, Math.min(today, 16)),
    }
  );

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

function seedOrMigrateDemoHousehold(db: Database) {
  const familyId = 'fam-demo-household';
  const adminId = 'usr-demo-admin';
  const spouseId = 'usr-demo-spouse';
  const siblingId = 'usr-demo-sibling';

  const existingDemo = queryOneSync<{ currency: string; monthly_budget: number }>(
    db,
    'SELECT currency, monthly_budget FROM families WHERE family_id = ?',
    [familyId]
  );

  // If the demo household already exists in old USD format, upgrade it cleanly to PKR
  if (existingDemo && existingDemo.currency !== 'PKR') {
    db.run(
      `UPDATE families SET family_name = ?, monthly_budget = ?, currency = 'PKR' WHERE family_id = ?`,
      ['The Ashraf Family', DEFAULT_MONTHLY_BUDGET, familyId]
    );
    db.run(`DELETE FROM expenses WHERE family_id = ?`, [familyId]);
    insertDemoExpenses(db, familyId, adminId, spouseId, siblingId);
    return;
  }

  // Also switch any other existing family still set to default USD if user just switched app to PKR
  const existingCount = queryOneSync<{ cnt: number }>(
    db,
    'SELECT COUNT(*) as cnt FROM families'
  );
  if (existingCount && existingCount.cnt > 0) return;

  const nowIso = new Date().toISOString();
  db.run(
    `INSERT INTO families (family_id, family_name, monthly_budget, currency, invite_code, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [familyId, 'The Ashraf Family', DEFAULT_MONTHLY_BUDGET, 'PKR', 'HOME-DEMO26', nowIso]
  );

  const demoPass = hashPassword('demo1234');
  db.run(
    `INSERT INTO users (user_id, name, email, password_hash, auth_provider, role, family_id, avatar_color, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [adminId, 'Amina Ashraf', 'demo@homeledger.app', demoPass, 'email', 'Admin', familyId, '#0d9488', nowIso]
  );
  db.run(
    `INSERT INTO users (user_id, name, email, password_hash, auth_provider, role, family_id, avatar_color, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [spouseId, 'Omar Ashraf', 'omar@homeledger.app', demoPass, 'email', 'Member', familyId, '#2563eb', nowIso]
  );
  db.run(
    `INSERT INTO users (user_id, name, email, password_hash, auth_provider, role, family_id, avatar_color, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [siblingId, 'Zara Ashraf', 'zara@homeledger.app', demoPass, 'email', 'Member', familyId, '#7c3aed', nowIso]
  );

  insertDemoExpenses(db, familyId, adminId, spouseId, siblingId);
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
      seedOrMigrateDemoHousehold(db);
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
