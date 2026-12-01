import crypto from 'crypto';
import {
  DEFAULT_CATEGORY_BUDGETS,
  DEFAULT_MONTHLY_BUDGET,
  EXPENSE_CATEGORIES,
  getTodayISO,
  type ExpenseCategory,
} from './constants';
import { FIRESTORE_COLLECTIONS } from './firebase-config';
import {
  batchWriteDocs,
  deleteDocById,
  getDocById,
  patchDoc,
  queryByField,
  queryDocIdsByField,
  setDoc,
} from './firestore-store';
import type {
  BillReminderRecord,
  CategoryBudgetRecord,
  ExpenseRecord,
  ExpenseWithUser,
  FamilyRecord,
  SavingsGoalRecord,
  UserRecord,
} from './types';

export { FirebasePermissionError, checkFirestoreHealth } from './firestore-store';

const C = FIRESTORE_COLLECTIONS;
const DEMO_DATA_VERSION = 'v5-firebase-complete-pkr';

type StoredUserRecord = UserRecord & { password_hash: string };
type StoredSessionRecord = {
  session_id: string;
  user_id: string;
  expires_at: string;
  created_at: string;
};

type GlobalWithSeed = typeof globalThis & {
  __homeLedgerFirebaseSeededVersion?: string;
};
const g = globalThis as GlobalWithSeed;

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

export function stripPasswordHash(u: StoredUserRecord): UserRecord {
  const { password_hash: _ignored, ...safe } = u;
  void _ignored;
  return safe;
}

// ==================== FAMILIES ====================

export async function getFamilyById(familyId: string): Promise<FamilyRecord | null> {
  return getDocById<FamilyRecord>(C.families, familyId);
}

export async function getFamilyByInviteCode(code: string): Promise<FamilyRecord | null> {
  const normalized = code.trim().toUpperCase();
  const matches = await queryByField<FamilyRecord>(
    C.families,
    'invite_code',
    normalized
  );
  return matches[0] || null;
}

export async function createFamilyRecord(family: FamilyRecord): Promise<void> {
  await setDoc(C.families, family.family_id, family);
  await ensureCategoryBudgetsForFamily(family.family_id);
}

export async function updateFamilyRecord(
  familyId: string,
  updates: Partial<FamilyRecord>
): Promise<void> {
  await patchDoc(C.families, familyId, updates as Record<string, unknown>);
}

// ==================== USERS ====================

export async function getUserById(userId: string): Promise<StoredUserRecord | null> {
  return getDocById<StoredUserRecord>(C.users, userId);
}

export async function getUserByEmail(email: string): Promise<StoredUserRecord | null> {
  const normalized = email.trim().toLowerCase();
  const matches = await queryByField<StoredUserRecord>(C.users, 'email', normalized);
  return matches[0] || null;
}

export async function getUsersByFamily(familyId: string): Promise<UserRecord[]> {
  const raw = await queryByField<StoredUserRecord>(C.users, 'family_id', familyId);
  return raw
    .map(stripPasswordHash)
    .sort((a, b) => {
      if (a.role === 'Admin' && b.role !== 'Admin') return -1;
      if (a.role !== 'Admin' && b.role === 'Admin') return 1;
      return a.name.localeCompare(b.name);
    });
}

export async function createUserRecord(user: StoredUserRecord): Promise<void> {
  await setDoc(C.users, user.user_id, {
    ...user,
    email: user.email.trim().toLowerCase(),
  });
}

export async function updateUserRecord(
  userId: string,
  updates: Partial<StoredUserRecord>
): Promise<void> {
  await patchDoc(C.users, userId, updates as Record<string, unknown>);
}

// ==================== SESSIONS ====================

export async function createSessionRecord(session: StoredSessionRecord): Promise<void> {
  await setDoc(C.sessions, session.session_id, session);
}

export async function getSessionRecord(
  sessionId: string
): Promise<StoredSessionRecord | null> {
  return getDocById<StoredSessionRecord>(C.sessions, sessionId);
}

export async function deleteSessionRecord(sessionId: string): Promise<void> {
  await deleteDocById(C.sessions, sessionId);
}

// ==================== EXPENSES & INCOME ====================

export async function getExpensesByFamily(
  familyId: string,
  members?: UserRecord[]
): Promise<ExpenseWithUser[]> {
  const [rawExpenses, familyMembers] = await Promise.all([
    queryByField<ExpenseRecord>(C.expenses, 'family_id', familyId),
    members ? Promise.resolve(members) : getUsersByFamily(familyId),
  ]);

  const memberMap = new Map(familyMembers.map((m) => [m.user_id, m]));

  return rawExpenses
    .map((e) => {
      const payer = memberMap.get(e.user_id);
      const creator = memberMap.get(e.created_by);
      return {
        ...e,
        transaction_type: e.transaction_type === 'income' ? 'income' : 'expense',
        amount: Number(e.amount || 0),
        is_recurring: Number(e.is_recurring || 0),
        paid_by_name: payer?.name || 'Former Member',
        paid_by_color: payer?.avatar_color || '#64748b',
        created_by_name: creator?.name || 'Former Member',
      } as ExpenseWithUser;
    })
    .sort((a, b) => {
      if (a.expense_date !== b.expense_date) {
        return a.expense_date < b.expense_date ? 1 : -1;
      }
      return a.created_at < b.created_at ? 1 : -1;
    });
}

export async function getExpenseById(expenseId: string): Promise<ExpenseRecord | null> {
  return getDocById<ExpenseRecord>(C.expenses, expenseId);
}

export async function createExpenseRecord(expense: ExpenseRecord): Promise<void> {
  await setDoc(C.expenses, expense.expense_id, expense);
}

export async function updateExpenseRecord(
  expenseId: string,
  updates: Partial<ExpenseRecord>
): Promise<void> {
  await patchDoc(C.expenses, expenseId, updates as Record<string, unknown>);
}

export async function deleteExpenseRecord(expenseId: string): Promise<void> {
  await deleteDocById(C.expenses, expenseId);
}

// ==================== CATEGORY BUDGETS ====================

function categoryBudgetDocId(familyId: string, category: string): string {
  const safeCat = category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `${familyId}__${safeCat}`;
}

export async function getCategoryBudgetsByFamily(
  familyId: string
): Promise<CategoryBudgetRecord[]> {
  const items = await queryByField<CategoryBudgetRecord>(
    C.categoryBudgets,
    'family_id',
    familyId
  );
  return items.sort((a, b) => a.category.localeCompare(b.category));
}

export async function ensureCategoryBudgetsForFamily(
  familyId: string
): Promise<CategoryBudgetRecord[]> {
  const existing = await getCategoryBudgetsByFamily(familyId);
  const existingCats = new Set(existing.map((b) => b.category));
  const nowIso = new Date().toISOString();

  const missingWrites: { collection: string; id: string; data: CategoryBudgetRecord }[] = [];
  for (const cat of EXPENSE_CATEGORIES) {
    if (!existingCats.has(cat)) {
      const id = categoryBudgetDocId(familyId, cat);
      missingWrites.push({
        collection: C.categoryBudgets,
        id,
        data: {
          budget_id: id,
          family_id: familyId,
          category: cat,
          monthly_limit: DEFAULT_CATEGORY_BUDGETS[cat],
          updated_at: nowIso,
        },
      });
    }
  }

  if (missingWrites.length > 0) {
    await batchWriteDocs(missingWrites);
    return [...existing, ...missingWrites.map((w) => w.data)].sort((a, b) =>
      a.category.localeCompare(b.category)
    );
  }
  return existing;
}

export async function upsertCategoryBudgets(
  familyId: string,
  limits: Record<string, number>
): Promise<CategoryBudgetRecord[]> {
  const nowIso = new Date().toISOString();
  const writes: { collection: string; id: string; data: CategoryBudgetRecord }[] = [];

  for (const cat of EXPENSE_CATEGORIES) {
    if (limits[cat] === undefined) continue;
    const val = Number(limits[cat]);
    if (!Number.isFinite(val) || val < 0) continue;
    const id = categoryBudgetDocId(familyId, cat);
    writes.push({
      collection: C.categoryBudgets,
      id,
      data: {
        budget_id: id,
        family_id: familyId,
        category: cat as ExpenseCategory,
        monthly_limit: Math.round(val),
        updated_at: nowIso,
      },
    });
  }

  if (writes.length > 0) {
    await batchWriteDocs(writes);
  }
  return getCategoryBudgetsByFamily(familyId);
}

// ==================== BILL REMINDERS ====================

export async function getBillsByFamily(familyId: string): Promise<BillReminderRecord[]> {
  const bills = await queryByField<BillReminderRecord>(
    C.billReminders,
    'family_id',
    familyId
  );
  return bills.sort((a, b) => a.due_day - b.due_day || a.title.localeCompare(b.title));
}

export async function getBillById(billId: string): Promise<BillReminderRecord | null> {
  return getDocById<BillReminderRecord>(C.billReminders, billId);
}

export async function createBillRecord(bill: BillReminderRecord): Promise<void> {
  await setDoc(C.billReminders, bill.bill_id, bill);
}

export async function updateBillRecord(
  billId: string,
  updates: Partial<BillReminderRecord>
): Promise<void> {
  await patchDoc(C.billReminders, billId, updates as Record<string, unknown>);
}

export async function deleteBillRecord(billId: string): Promise<void> {
  await deleteDocById(C.billReminders, billId);
}

// ==================== SAVINGS GOALS ====================

export async function getSavingsGoalsByFamily(
  familyId: string
): Promise<SavingsGoalRecord[]> {
  const goals = await queryByField<SavingsGoalRecord>(
    C.savingsGoals,
    'family_id',
    familyId
  );
  return goals.sort((a, b) => (a.created_at > b.created_at ? 1 : -1));
}

export async function getSavingsGoalById(
  goalId: string
): Promise<SavingsGoalRecord | null> {
  return getDocById<SavingsGoalRecord>(C.savingsGoals, goalId);
}

export async function createSavingsGoalRecord(goal: SavingsGoalRecord): Promise<void> {
  await setDoc(C.savingsGoals, goal.goal_id, goal);
}

export async function updateSavingsGoalRecord(
  goalId: string,
  updates: Partial<SavingsGoalRecord>
): Promise<void> {
  await patchDoc(C.savingsGoals, goalId, updates as Record<string, unknown>);
}

export async function deleteSavingsGoalRecord(goalId: string): Promise<void> {
  await deleteDocById(C.savingsGoals, goalId);
}

// ==================== RECURRING AUTO-SYNC ====================

export async function syncRecurringExpensesForFamily(familyId: string): Promise<number> {
  const all = await queryByField<ExpenseRecord>(C.expenses, 'family_id', familyId);
  const templates = all.filter(
    (e) => Number(e.is_recurring) === 1 && !e.recurring_parent_id
  );
  if (templates.length === 0) return 0;

  const existingOccKeys = new Set(
    all
      .filter((e) => e.recurring_parent_id && e.recurring_month)
      .map((e) => `${e.recurring_parent_id}__${e.recurring_month}`)
  );

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const nowIso = now.toISOString();

  const writes: { collection: string; id: string; data: ExpenseRecord }[] = [];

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
      const occKey = `${tpl.expense_id}__${monthKey}`;

      if (!existingOccKeys.has(occKey)) {
        const lastDay = new Date(y, m, 0).getDate();
        const clampedDay = Math.min(dayOfMonth, lastDay);
        const occDate = `${monthKey}-${String(clampedDay).padStart(2, '0')}`;
        const occId = `exp-${crypto.randomUUID()}`;

        writes.push({
          collection: C.expenses,
          id: occId,
          data: {
            expense_id: occId,
            family_id: tpl.family_id,
            user_id: tpl.user_id,
            created_by: tpl.created_by,
            transaction_type: tpl.transaction_type || 'expense',
            item_name: tpl.item_name,
            category: tpl.category,
            amount: Number(tpl.amount),
            payment_method: tpl.payment_method,
            expense_date: occDate,
            is_recurring: 1,
            recurring_parent_id: tpl.expense_id,
            recurring_month: monthKey,
            created_at: nowIso,
            updated_at: nowIso,
          },
        });
        existingOccKeys.add(occKey);
      }

      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }

  if (writes.length > 0) {
    await batchWriteDocs(writes);
  }
  return writes.length;
}

// ==================== DEMO HOUSEHOLD SEED IN FIRESTORE ====================

export async function ensureDemoHouseholdSeeded(): Promise<void> {
  if (g.__homeLedgerFirebaseSeededVersion === DEMO_DATA_VERSION) {
    return;
  }

  const meta = await getDocById<{ value: string }>(C.appMeta, 'demo_version');
  if (meta?.value === DEMO_DATA_VERSION) {
    g.__homeLedgerFirebaseSeededVersion = DEMO_DATA_VERSION;
    return;
  }

  const familyId = 'fam-demo-household';
  const adminId = 'usr-demo-admin';
  const spouseId = 'usr-demo-spouse';
  const sonId = 'usr-demo-sibling';
  const daughterId = 'usr-demo-daughter';

  const now = new Date();
  const nowIso = now.toISOString();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayIso = getTodayISO();
  const currentMonthKey = todayIso.slice(0, 7);
  const demoPass = hashPassword('demo1234');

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

  // Clear any old demo records before reseeding cleanly
  const [oldExpIds, oldBillIds, oldGoalIds] = await Promise.all([
    queryDocIdsByField(C.expenses, 'family_id', familyId),
    queryDocIdsByField(C.billReminders, 'family_id', familyId),
    queryDocIdsByField(C.savingsGoals, 'family_id', familyId),
  ]);

  const deletes = [
    ...oldExpIds.map((id) => ({ collection: C.expenses, id })),
    ...oldBillIds.map((id) => ({ collection: C.billReminders, id })),
    ...oldGoalIds.map((id) => ({ collection: C.savingsGoals, id })),
  ];

  const writes: { collection: string; id: string; data: object }[] = [];

  // Family
  writes.push({
    collection: C.families,
    id: familyId,
    data: {
      family_id: familyId,
      family_name: 'The Ashraf Family',
      monthly_budget: DEFAULT_MONTHLY_BUDGET,
      currency: 'PKR',
      invite_code: 'HOME-DEMO26',
      created_at: nowIso,
    } satisfies FamilyRecord,
  });

  // 4 Demo Users
  const demoUsers: StoredUserRecord[] = [
    {
      user_id: adminId,
      name: 'Imran Ashraf',
      email: 'demo@homeledger.app',
      password_hash: demoPass,
      auth_provider: 'email',
      role: 'Admin',
      family_id: familyId,
      avatar_color: '#0f766e',
      created_at: nowIso,
    },
    {
      user_id: spouseId,
      name: 'Amina Ashraf',
      email: 'omar@homeledger.app',
      password_hash: demoPass,
      auth_provider: 'email',
      role: 'Admin',
      family_id: familyId,
      avatar_color: '#b45309',
      created_at: nowIso,
    },
    {
      user_id: sonId,
      name: 'Omar Ashraf',
      email: 'zara@homeledger.app',
      password_hash: demoPass,
      auth_provider: 'email',
      role: 'Member',
      family_id: familyId,
      avatar_color: '#2563eb',
      created_at: nowIso,
    },
    {
      user_id: daughterId,
      name: 'Zara Ashraf',
      email: 'daughter@homeledger.app',
      password_hash: demoPass,
      auth_provider: 'email',
      role: 'Member',
      family_id: familyId,
      avatar_color: '#7c3aed',
      created_at: nowIso,
    },
  ];
  for (const u of demoUsers) {
    writes.push({ collection: C.users, id: u.user_id, data: u });
  }

  // Category Budgets
  for (const cat of EXPENSE_CATEGORIES) {
    const id = categoryBudgetDocId(familyId, cat);
    writes.push({
      collection: C.categoryBudgets,
      id,
      data: {
        budget_id: id,
        family_id: familyId,
        category: cat,
        monthly_limit: DEFAULT_CATEGORY_BUDGETS[cat],
        updated_at: nowIso,
      } satisfies CategoryBudgetRecord,
    });
  }

  // Recurring + 12+ months history + last 15 days detailed transactions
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

  // Recurring monthly templates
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

  const addMonthHistory = (y: number, m0: number, isSummer: boolean) => {
    const wave = ((y * 12 + m0) % 4) * 1100;
    const summerElecBoost = isSummer ? 11000 : 0;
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
        amount: 28500 + wave,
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
        amount: 7200 + (m0 % 3) * 1200,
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
      }
    );
  };

  for (let m = 0; m < 12; m++) {
    addMonthHistory(prevYear, m, m >= 4 && m <= 8);
  }
  for (let m = 0; m < currentMonth; m++) {
    addMonthHistory(currentYear, m, m >= 4 && m <= 8);
  }

  // Recent 14 days detailed daily entries including Today
  const recentCatalog: Omit<SeedTxn, 'date'>[] = [
    { userId: spouseId, type: 'expense', item: 'Fresh Milk, Dahi & Breakfast Bakery', category: 'Groceries & Rashan', amount: 1850, method: 'Cash' },
    { userId: adminId, type: 'expense', item: 'PSO Hi-Octane Petrol Refill', category: 'Transport/Fuel', amount: 4800, method: 'Card' },
    { userId: daughterId, type: 'expense', item: 'Evening Chai, Samosa & Fruit Chaat', category: 'Dining Out', amount: 1450, method: 'JazzCash/EasyPaisa' },
    { userId: spouseId, type: 'expense', item: 'Fresh Sabzi & Fruit Mandi Haul', category: 'Groceries & Rashan', amount: 3900, method: 'Cash' },
    { userId: sonId, type: 'income', item: 'Freelance UI Design Milestone', category: 'Business & Freelance', amount: 32000, method: 'Bank Transfer' },
    { userId: adminId, type: 'expense', item: 'Metro Cash & Carry Weekly Rashan', category: 'Groceries & Rashan', amount: 18500, method: 'Card' },
    { userId: daughterId, type: 'expense', item: 'Dental Checkup & Pharmacy Medicines', category: 'Medical & Health', amount: 5400, method: 'Card' },
    { userId: sonId, type: 'expense', item: 'Family Mutton Karahi & Garlic Naan', category: 'Dining Out', amount: 7400, method: 'Card' },
    { userId: adminId, type: 'expense', item: 'LESCO Electricity & SNGPL Gas Bill', category: 'Utility Bills', amount: 21500, method: 'JazzCash/EasyPaisa' },
    { userId: daughterId, type: 'expense', item: 'Exam Prep Guides & Stationery', category: 'Education/School Fees', amount: 4200, method: 'Cash' },
    { userId: sonId, type: 'expense', item: 'Car Wash & Engine Oil Service', category: 'Transport/Fuel', amount: 4600, method: 'Cash' },
    { userId: spouseId, type: 'expense', item: 'Home Cleaning & Kitchen Supplies', category: 'Miscellaneous', amount: 5200, method: 'Card' },
    { userId: adminId, type: 'expense', item: 'Weekend Family Pizza & Desserts', category: 'Dining Out', amount: 5600, method: 'Card' },
    { userId: spouseId, type: 'expense', item: 'Whole Wheat Atta, Eggs & Fruits', category: 'Groceries & Rashan', amount: 7200, method: 'Cash' },
  ];
  const dayOffsets = [0, 0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 9, 11];
  recentCatalog.forEach((entry, idx) => {
    const offset = dayOffsets[idx] ?? idx;
    seeds.push({ ...entry, date: offset === 0 ? todayIso : daysAgo(offset) });
  });

  for (const s of seeds) {
    const expId = `exp-${crypto.randomUUID()}`;
    writes.push({
      collection: C.expenses,
      id: expId,
      data: {
        expense_id: expId,
        family_id: familyId,
        user_id: s.userId,
        created_by: s.userId,
        transaction_type: s.type,
        item_name: s.item,
        category: s.category as ExpenseRecord['category'],
        amount: s.amount,
        payment_method: s.method as ExpenseRecord['payment_method'],
        expense_date: s.date,
        is_recurring: s.recurring ? 1 : 0,
        recurring_parent_id: null,
        recurring_month: s.recurring ? s.date.slice(0, 7) : null,
        created_at: nowIso,
        updated_at: nowIso,
      } satisfies ExpenseRecord,
    });
  }

  // Upcoming Monthly Bills
  const demoBills = [
    { title: 'House Rent (Monthly)', category: 'House Rent/Maintenance', amount: 55000, method: 'Bank Transfer', dueDay: 2, paidMonth: currentMonthKey },
    { title: 'WASA Water & Society Maintenance', category: 'Utility Bills', amount: 4200, method: 'JazzCash/EasyPaisa', dueDay: 10, paidMonth: null },
    { title: 'Domestic Staff Monthly Salary', category: 'House Rent/Maintenance', amount: 14000, method: 'Cash', dueDay: 15, paidMonth: null },
    { title: 'PTCL / StormFiber Broadband', category: 'Utility Bills', amount: 4800, method: 'JazzCash/EasyPaisa', dueDay: 18, paidMonth: currentMonthKey },
    { title: 'SNGPL Winter Gas Bill', category: 'Utility Bills', amount: 6800, method: 'JazzCash/EasyPaisa', dueDay: 22, paidMonth: null },
  ];
  for (const b of demoBills) {
    const billId = `bill-${crypto.randomUUID()}`;
    writes.push({
      collection: C.billReminders,
      id: billId,
      data: {
        bill_id: billId,
        family_id: familyId,
        title: b.title,
        category: b.category as ExpenseCategory,
        amount: b.amount,
        payment_method: b.method as BillReminderRecord['payment_method'],
        due_day: b.dueDay,
        last_paid_month: b.paidMonth,
        created_by: adminId,
        created_at: nowIso,
      } satisfies BillReminderRecord,
    });
  }

  // Family Savings Goals
  const demoGoals = [
    { title: 'Emergency Medical & Rainy-Day Fund', target: 500000, current: 345000, targetDate: `${currentYear + 1}-06-30`, tag: 'Emergency Fund' },
    { title: 'Home Kitchen & Solar Renovation', target: 450000, current: 215000, targetDate: `${currentYear + 1}-12-31`, tag: 'Home Renovation' },
    { title: 'Family Umrah & Northern Areas Trip', target: 600000, current: 270000, targetDate: `${currentYear + 2}-03-15`, tag: 'Family Travel' },
  ];
  for (const gItem of demoGoals) {
    const goalId = `goal-${crypto.randomUUID()}`;
    writes.push({
      collection: C.savingsGoals,
      id: goalId,
      data: {
        goal_id: goalId,
        family_id: familyId,
        title: gItem.title,
        target_amount: gItem.target,
        current_amount: gItem.current,
        target_date: gItem.targetDate,
        category_tag: gItem.tag,
        created_at: nowIso,
        updated_at: nowIso,
      } satisfies SavingsGoalRecord,
    });
  }

  // Mark seeded version
  writes.push({
    collection: C.appMeta,
    id: 'demo_version',
    data: { key: 'demo_version', value: DEMO_DATA_VERSION, updated_at: nowIso },
  });

  await batchWriteDocs(writes, deletes);
  await syncRecurringExpensesForFamily(familyId);
  g.__homeLedgerFirebaseSeededVersion = DEMO_DATA_VERSION;
}
