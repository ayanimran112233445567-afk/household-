import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import {
  DEFAULT_CATEGORY_BUDGETS,
  DEFAULT_CURRENCY,
  DEFAULT_MONTHLY_BUDGET,
  EXPENSE_CATEGORIES,
  getTodayISO,
} from './constants';

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'homeledger-data')
  : path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'family-expenses.sqlite');

const DEMO_DATA_VERSION = 'v4-complete-budget-suite-pkr';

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
      transaction_type TEXT NOT NULL DEFAULT 'expense',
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

    CREATE TABLE IF NOT EXISTS category_budgets (
      budget_id TEXT PRIMARY KEY,
      family_id TEXT NOT NULL,
      category TEXT NOT NULL,
      monthly_limit REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE (family_id, category),
      FOREIGN KEY (family_id) REFERENCES families(family_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bill_reminders (
      bill_id TEXT PRIMARY KEY,
      family_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      due_day INTEGER NOT NULL DEFAULT 5,
      last_paid_month TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (family_id) REFERENCES families(family_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS savings_goals (
      goal_id TEXT PRIMARY KEY,
      family_id TEXT NOT NULL,
      title TEXT NOT NULL,
      target_amount REAL NOT NULL,
      current_amount REAL NOT NULL DEFAULT 0,
      target_date TEXT,
      category_tag TEXT NOT NULL DEFAULT 'General',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (family_id) REFERENCES families(family_id) ON DELETE CASCADE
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
    CREATE INDEX IF NOT EXISTS idx_cat_budgets_family ON category_budgets(family_id);
    CREATE INDEX IF NOT EXISTS idx_bills_family ON bill_reminders(family_id);
    CREATE INDEX IF NOT EXISTS idx_savings_family ON savings_goals(family_id);
  `);

  // Non-destructive column migration for existing SQLite files created before transaction_type existed
  const cols = queryAllSync<{ name: string }>(db, 'PRAGMA table_info(expenses)');
  const hasType = cols.some((c) => c.name === 'transaction_type');
  if (!hasType) {
    db.run(
      `ALTER TABLE expenses ADD COLUMN transaction_type TEXT NOT NULL DEFAULT 'expense'`
    );
  }
}

function seedCategoryBudgetsForFamily(db: Database, familyId: string) {
  const nowIso = new Date().toISOString();
  for (const cat of EXPENSE_CATEGORIES) {
    const existing = queryOneSync<{ budget_id: string }>(
      db,
      'SELECT budget_id FROM category_budgets WHERE family_id = ? AND category = ?',
      [familyId, cat]
    );
    if (!existing) {
      db.run(
        `INSERT INTO category_budgets (budget_id, family_id, category, monthly_limit, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          `cb-${crypto.randomUUID()}`,
          familyId,
          cat,
          DEFAULT_CATEGORY_BUDGETS[cat],
          nowIso,
        ]
      );
    }
  }
}

function insertRichPakistaniDemoData(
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
  const currentMonthKey = todayIso.slice(0, 7);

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

  type SeedTxn = {
    userId: string;
    type: 'expense' | 'income';
    item: string;
    category: string;
    amount: number;
    method: string;
    date: string;
    recurring?: boolean;
  };

  const seeds: SeedTxn[] = [];
  const prevYear = currentYear - 1;

  // 1. Recurring Monthly Income & Core Fixed Expenses (auto-sync across 24 months)
  seeds.push(
    {
      userId: adminId,
      type: 'income',
      item: 'Monthly Salary (Imran)',
      category: 'Salary',
      amount: 215000,
      method: 'Bank Transfer',
      date: fmtDate(prevYear, 0, 1),
      recurring: true,
    },
    {
      userId: spouseId,
      type: 'income',
      item: 'Freelance & Consulting Income',
      category: 'Business & Freelance',
      amount: 65000,
      method: 'Bank Transfer',
      date: fmtDate(prevYear, 0, 5),
      recurring: true,
    },
    {
      userId: adminId,
      type: 'expense',
      item: 'Monthly House Rent',
      category: 'House Rent/Maintenance',
      amount: 55000,
      method: 'Bank Transfer',
      date: fmtDate(prevYear, 0, 2),
      recurring: true,
    },
    {
      userId: spouseId,
      type: 'expense',
      item: 'StormFiber Internet & Home Wi-Fi',
      category: 'Utility Bills',
      amount: 4800,
      method: 'JazzCash/EasyPaisa',
      date: fmtDate(prevYear, 0, 4),
      recurring: true,
    },
    {
      userId: adminId,
      type: 'expense',
      item: 'School & Academy Tuition Fee',
      category: 'Education/School Fees',
      amount: 22000,
      method: 'Bank Transfer',
      date: fmtDate(prevYear, 0, 7),
      recurring: true,
    }
  );

  // 2. Historical Months across Previous Year + Current Year (before current month)
  const addMonthHistory = (y: number, m0: number, isSummer: boolean) => {
    const wave = ((y * 12 + m0) % 4) * 1100;
    const summerElecBoost = isSummer ? 11000 : 0;

    // Extra occasional income (bonus / rental)
    if (m0 % 2 === 0) {
      seeds.push({
        userId: sonId,
        type: 'income',
        item: 'Part-Time Web Project Payout',
        category: 'Business & Freelance',
        amount: 24000 + (m0 % 3) * 4000,
        method: 'JazzCash/EasyPaisa',
        date: fmtDate(y, m0, 14),
      });
    }

    seeds.push(
      {
        userId: spouseId,
        type: 'expense',
        item: 'Imtiaz / Metro Monthly Rashan & Atta',
        category: 'Groceries & Rashan',
        amount: 26500 + wave,
        method: 'Card',
        date: fmtDate(y, m0, 3),
      },
      {
        userId: adminId,
        type: 'expense',
        item: 'LESCO Electricity & SNGPL Gas Bill',
        category: 'Utility Bills',
        amount: 16500 + summerElecBoost + (m0 % 3) * 1400,
        method: 'JazzCash/EasyPaisa',
        date: fmtDate(y, m0, 9),
      },
      {
        userId: sonId,
        type: 'expense',
        item: 'PSO Petrol Full Tank & Bike Fuel',
        category: 'Transport/Fuel',
        amount: 11200 + (m0 % 3) * 1200,
        method: 'Card',
        date: fmtDate(y, m0, 12),
      },
      {
        userId: spouseId,
        type: 'expense',
        item: 'Fresh Chicken, Mutton & Sabzi Mandi',
        category: 'Groceries & Rashan',
        amount: 11400 + (m0 % 2) * 1300,
        method: 'Cash',
        date: fmtDate(y, m0, 15),
      },
      {
        userId: daughterId,
        type: 'expense',
        item: 'Family Sunday BBQ & Karahi Dinner',
        category: 'Dining Out',
        amount: 6800 + (m0 % 3) * 1200,
        method: 'Card',
        date: fmtDate(y, m0, 18),
      },
      {
        userId: adminId,
        type: 'expense',
        item: 'Pharmacy, Vitamins & Lab Checkup',
        category: 'Medical & Health',
        amount: 4600 + (m0 % 4) * 1100,
        method: 'Cash',
        date: fmtDate(y, m0, 21),
      },
      {
        userId: daughterId,
        type: 'expense',
        item: 'Clothing, Shoes & Home Essentials',
        category: 'Miscellaneous',
        amount: 8500 + (m0 % 3) * 1800,
        method: 'Card',
        date: fmtDate(y, m0, 24),
      },
      {
        userId: sonId,
        type: 'expense',
        item: 'University Books & Stationery',
        category: 'Education/School Fees',
        amount: 3400 + (m0 % 2) * 900,
        method: 'JazzCash/EasyPaisa',
        date: fmtDate(y, m0, 26),
      },
      {
        userId: spouseId,
        type: 'expense',
        item: 'Home Maintenance & Staff Salary',
        category: 'House Rent/Maintenance',
        amount: 14000,
        method: 'Cash',
        date: fmtDate(y, m0, 27),
      }
    );
  };

  for (let m = 0; m < 12; m++) {
    addMonthHistory(prevYear, m, m >= 4 && m <= 8);
  }
  for (let m = 0; m < currentMonth; m++) {
    addMonthHistory(currentYear, m, m >= 4 && m <= 8);
  }

  // 3. Detailed Day-by-Day Entries Across the Last 21 Days (including Today & Current Month!)
  const recentCatalog: Omit<SeedTxn, 'date'>[] = [
    // Day 0 (Today)
    {
      userId: spouseId,
      type: 'expense',
      item: 'Fresh Milk, Dahi & Breakfast Bakery',
      category: 'Groceries & Rashan',
      amount: 1850,
      method: 'Cash',
    },
    {
      userId: adminId,
      type: 'expense',
      item: 'PSO Hi-Octane Petrol Refill',
      category: 'Transport/Fuel',
      amount: 4800,
      method: 'Card',
    },
    {
      userId: daughterId,
      type: 'expense',
      item: 'Evening Chai, Samosa & Fruit Chaat',
      category: 'Dining Out',
      amount: 1450,
      method: 'JazzCash/EasyPaisa',
    },
    // Day 1 (Yesterday)
    {
      userId: spouseId,
      type: 'expense',
      item: 'Fresh Sabzi & Fruit Mandi Haul',
      category: 'Groceries & Rashan',
      amount: 3900,
      method: 'Cash',
    },
    {
      userId: sonId,
      type: 'income',
      item: 'Freelance UI Design Milestone',
      category: 'Business & Freelance',
      amount: 32000,
      method: 'Bank Transfer',
    },
    // Day 2
    {
      userId: adminId,
      type: 'expense',
      item: 'Metro Cash & Carry Weekly Rashan',
      category: 'Groceries & Rashan',
      amount: 18500,
      method: 'Card',
    },
    {
      userId: daughterId,
      type: 'expense',
      item: 'Dental Checkup & Pharmacy Medicines',
      category: 'Medical & Health',
      amount: 5400,
      method: 'Card',
    },
    // Day 3
    {
      userId: sonId,
      type: 'expense',
      item: 'Family Mutton Karahi & Garlic Naan',
      category: 'Dining Out',
      amount: 7400,
      method: 'Card',
    },
    {
      userId: spouseId,
      type: 'expense',
      item: 'Fresh Desi Chicken & Mutton',
      category: 'Groceries & Rashan',
      amount: 6400,
      method: 'Cash',
    },
    // Day 4
    {
      userId: adminId,
      type: 'expense',
      item: 'LESCO Electricity & SNGPL Gas Bill',
      category: 'Utility Bills',
      amount: 21500,
      method: 'JazzCash/EasyPaisa',
    },
    {
      userId: daughterId,
      type: 'expense',
      item: 'Exam Prep Guides & Stationery',
      category: 'Education/School Fees',
      amount: 4200,
      method: 'Cash',
    },
    // Day 5
    {
      userId: sonId,
      type: 'expense',
      item: 'Car Wash & Engine Oil Service',
      category: 'Transport/Fuel',
      amount: 4600,
      method: 'Cash',
    },
    {
      userId: spouseId,
      type: 'expense',
      item: 'Home Cleaning & Kitchen Supplies',
      category: 'Miscellaneous',
      amount: 5200,
      method: 'Card',
    },
    // Day 6
    {
      userId: adminId,
      type: 'expense',
      item: 'Weekend Family Pizza & Desserts',
      category: 'Dining Out',
      amount: 5600,
      method: 'Card',
    },
    // Day 7
    {
      userId: spouseId,
      type: 'expense',
      item: 'Whole Wheat Atta, Eggs & Fruits',
      category: 'Groceries & Rashan',
      amount: 7200,
      method: 'Cash',
    },
    // Day 8
    {
      userId: daughterId,
      type: 'expense',
      item: 'Winter Shawls & Kids Clothing',
      category: 'Miscellaneous',
      amount: 11200,
      method: 'Card',
    },
    // Day 9
    {
      userId: sonId,
      type: 'expense',
      item: 'Bike Petrol & Tire Repair',
      category: 'Transport/Fuel',
      amount: 2800,
      method: 'Cash',
    },
    // Day 10
    {
      userId: adminId,
      type: 'expense',
      item: 'Chughtai Lab Tests & Prescriptions',
      category: 'Medical & Health',
      amount: 7800,
      method: 'JazzCash/EasyPaisa',
    },
    // Day 11
    {
      userId: spouseId,
      type: 'expense',
      item: 'Cooking Oil, Basmati Rice & Spices',
      category: 'Groceries & Rashan',
      amount: 10800,
      method: 'Card',
    },
    // Day 12
    {
      userId: daughterId,
      type: 'expense',
      item: 'Online Course & Reference Books',
      category: 'Education/School Fees',
      amount: 3800,
      method: 'Card',
    },
    // Day 13
    {
      userId: sonId,
      type: 'expense',
      item: 'Sunday Halwa Puri Family Breakfast',
      category: 'Dining Out',
      amount: 2950,
      method: 'Cash',
    },
    // Day 14
    {
      userId: adminId,
      type: 'expense',
      item: 'Jazz/Zong Family Mobile Packages',
      category: 'Utility Bills',
      amount: 3800,
      method: 'JazzCash/EasyPaisa',
    },
    // Day 15
    {
      userId: spouseId,
      type: 'expense',
      item: 'Plumber & AC Winter Service',
      category: 'House Rent/Maintenance',
      amount: 6500,
      method: 'Cash',
    },
  ];

  const dayOffsets = [
    0, 0, 0,
    1, 1,
    2, 2,
    3, 3,
    4, 4,
    5, 5,
    6,
    7, 8, 9, 10, 11, 12, 13, 14, 15,
  ];

  recentCatalog.forEach((entry, idx) => {
    const offset = dayOffsets[idx] ?? idx;
    const dIso = offset === 0 ? todayIso : daysAgo(offset);
    seeds.push({ ...entry, date: dIso });
  });

  for (const s of seeds) {
    const expId = `exp-${crypto.randomUUID()}`;
    db.run(
      `INSERT INTO expenses (
        expense_id, family_id, user_id, created_by, transaction_type, item_name, category,
        amount, payment_method, expense_date, is_recurring,
        recurring_parent_id, recurring_month, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        expId,
        familyId,
        s.userId,
        s.userId,
        s.type,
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

  // 4. Category-wise Monthly Budget Limits (pre-seeded so Groceries/Dining demonstrate live alerts!)
  db.run('DELETE FROM category_budgets WHERE family_id = ?', [familyId]);
  seedCategoryBudgetsForFamily(db, familyId);

  // 5. Upcoming Monthly Bill Reminders (some unpaid so user can test "Mark as Paid" immediately!)
  db.run('DELETE FROM bill_reminders WHERE family_id = ?', [familyId]);
  const demoBills = [
    {
      title: 'House Rent (Monthly)',
      category: 'House Rent/Maintenance',
      amount: 55000,
      method: 'Bank Transfer',
      dueDay: 2,
      paidMonth: currentMonthKey, // already paid this month
    },
    {
      title: 'WASA Water & Society Maintenance',
      category: 'Utility Bills',
      amount: 4200,
      method: 'JazzCash/EasyPaisa',
      dueDay: 10,
      paidMonth: null, // unpaid -> ready for "Mark as Paid"!
    },
    {
      title: 'Domestic Staff Monthly Salary',
      category: 'House Rent/Maintenance',
      amount: 14000,
      method: 'Cash',
      dueDay: 15,
      paidMonth: null, // unpaid -> ready for "Mark as Paid"!
    },
    {
      title: 'PTCL / StormFiber Broadband',
      category: 'Utility Bills',
      amount: 4800,
      method: 'JazzCash/EasyPaisa',
      dueDay: 18,
      paidMonth: currentMonthKey,
    },
    {
      title: 'SNGPL Winter Gas Bill',
      category: 'Utility Bills',
      amount: 6800,
      method: 'JazzCash/EasyPaisa',
      dueDay: 22,
      paidMonth: null, // unpaid -> ready for "Mark as Paid"!
    },
  ];
  for (const b of demoBills) {
    db.run(
      `INSERT INTO bill_reminders (bill_id, family_id, title, category, amount, payment_method, due_day, last_paid_month, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `bill-${crypto.randomUUID()}`,
        familyId,
        b.title,
        b.category,
        b.amount,
        b.method,
        b.dueDay,
        b.paidMonth,
        adminId,
        nowIso,
      ]
    );
  }

  // 6. Family Savings Goals Tracker
  db.run('DELETE FROM savings_goals WHERE family_id = ?', [familyId]);
  const demoGoals = [
    {
      title: 'Emergency Medical & Rainy-Day Fund',
      target: 500000,
      current: 345000,
      targetDate: `${currentYear + 1}-06-30`,
      tag: 'Emergency Fund',
    },
    {
      title: 'Home Kitchen & Solar Renovation',
      target: 450000,
      current: 215000,
      targetDate: `${currentYear + 1}-12-31`,
      tag: 'Home Renovation',
    },
    {
      title: 'Family Umrah & Northern Areas Trip',
      target: 600000,
      current: 270000,
      targetDate: `${currentYear + 2}-03-15`,
      tag: 'Family Travel',
    },
  ];
  for (const gItem of demoGoals) {
    db.run(
      `INSERT INTO savings_goals (goal_id, family_id, title, target_amount, current_amount, target_date, category_tag, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `goal-${crypto.randomUUID()}`,
        familyId,
        gItem.title,
        gItem.target,
        gItem.current,
        gItem.targetDate,
        gItem.tag,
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
      [familyId, 'The Ashraf Family', DEFAULT_MONTHLY_BUDGET, 'PKR', 'HOME-DEMO26', nowIso]
    );
  } else {
    db.run(
      `UPDATE families SET family_name = ?, monthly_budget = ?, currency = 'PKR' WHERE family_id = ?`,
      ['The Ashraf Family', DEFAULT_MONTHLY_BUDGET, familyId]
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

  db.run('DELETE FROM expenses WHERE family_id = ?', [familyId]);
  insertRichPakistaniDemoData(db, familyId, adminId, spouseId, sonId, daughterId);

  db.run(
    `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('demo_version', ?)`,
    [DEMO_DATA_VERSION]
  );
}

export async function ensureCategoryBudgetsForFamily(familyId: string): Promise<void> {
  const db = await getDb();
  seedCategoryBudgetsForFamily(db, familyId);
  persistDb(db);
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
 * Automatically generates monthly occurrences for transactions marked `is_recurring = 1`
 * up through the current calendar month without duplicating existing entries.
 */
export async function syncRecurringExpensesForFamily(familyId: string): Promise<number> {
  const db = await getDb();
  const templates = queryAllSync<{
    expense_id: string;
    family_id: string;
    user_id: string;
    created_by: string;
    transaction_type: string;
    item_name: string;
    category: string;
    amount: number;
    payment_method: string;
    expense_date: string;
  }>(
    db,
    `SELECT expense_id, family_id, user_id, created_by, COALESCE(transaction_type, 'expense') AS transaction_type,
            item_name, category, amount, payment_method, expense_date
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
            expense_id, family_id, user_id, created_by, transaction_type, item_name, category,
            amount, payment_method, expense_date, is_recurring,
            recurring_parent_id, recurring_month, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `exp-${crypto.randomUUID()}`,
            tpl.family_id,
            tpl.user_id,
            tpl.created_by,
            tpl.transaction_type || 'expense',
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
