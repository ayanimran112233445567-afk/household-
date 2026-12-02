import crypto from 'crypto';
import {
  DEFAULT_CATEGORY_BUDGETS,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
} from './constants';
import { FIRESTORE_COLLECTIONS } from './firebase-config';
import {
  batchWriteDocs,
  deleteDocById,
  getDocById,
  patchDoc,
  queryByField,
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

type StoredUserRecord = UserRecord & { password_hash: string };
type StoredSessionRecord = {
  session_id: string;
  user_id: string;
  expires_at: string;
  created_at: string;
};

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

// ==================== STRICT PER-USER EXPENSES & INCOME ====================

/**
 * Strictly returns ONLY transactions owned by `userId` (never returns another user's records).
 */
export async function getExpensesByUser(
  user: UserRecord
): Promise<ExpenseWithUser[]> {
  const rawExpenses = await queryByField<ExpenseRecord>(
    C.expenses,
    'user_id',
    user.user_id
  );

  return rawExpenses
    .filter((e) => e.user_id === user.user_id)
    .map((e) => ({
      ...e,
      transaction_type: e.transaction_type === 'income' ? ('income' as const) : ('expense' as const),
      amount: Number(e.amount || 0),
      is_recurring: Number(e.is_recurring || 0),
      paid_by_name: user.name,
      paid_by_color: user.avatar_color || '#0d9488',
      created_by_name: user.name,
    }))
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

// ==================== STRICT PER-USER CATEGORY BUDGETS ====================

function categoryBudgetDocId(userId: string, category: string): string {
  const safeCat = category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `${userId}__${safeCat}`;
}

export async function getCategoryBudgetsByUser(
  userId: string
): Promise<CategoryBudgetRecord[]> {
  const items = await queryByField<CategoryBudgetRecord>(
    C.categoryBudgets,
    'user_id',
    userId
  );
  return items
    .filter((b) => b.user_id === userId)
    .sort((a, b) => a.category.localeCompare(b.category));
}

export async function ensureCategoryBudgetsForUser(
  userId: string,
  familyId: string
): Promise<CategoryBudgetRecord[]> {
  const existing = await getCategoryBudgetsByUser(userId);
  const existingCats = new Set(existing.map((b) => b.category));
  const nowIso = new Date().toISOString();

  const missingWrites: { collection: string; id: string; data: CategoryBudgetRecord }[] = [];
  for (const cat of EXPENSE_CATEGORIES) {
    if (!existingCats.has(cat)) {
      const id = categoryBudgetDocId(userId, cat);
      missingWrites.push({
        collection: C.categoryBudgets,
        id,
        data: {
          budget_id: id,
          family_id: familyId,
          user_id: userId,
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

export async function upsertCategoryBudgetsForUser(
  userId: string,
  familyId: string,
  limits: Record<string, number>
): Promise<CategoryBudgetRecord[]> {
  const nowIso = new Date().toISOString();
  const writes: { collection: string; id: string; data: CategoryBudgetRecord }[] = [];

  for (const cat of EXPENSE_CATEGORIES) {
    if (limits[cat] === undefined) continue;
    const val = Number(limits[cat]);
    if (!Number.isFinite(val) || val < 0) continue;
    const id = categoryBudgetDocId(userId, cat);
    writes.push({
      collection: C.categoryBudgets,
      id,
      data: {
        budget_id: id,
        family_id: familyId,
        user_id: userId,
        category: cat as ExpenseCategory,
        monthly_limit: Math.round(val),
        updated_at: nowIso,
      },
    });
  }

  if (writes.length > 0) {
    await batchWriteDocs(writes);
  }
  return getCategoryBudgetsByUser(userId);
}

// ==================== STRICT PER-USER BILL REMINDERS ====================

export async function getBillsByUser(userId: string): Promise<BillReminderRecord[]> {
  const bills = await queryByField<BillReminderRecord>(
    C.billReminders,
    'created_by',
    userId
  );
  return bills
    .filter((b) => b.created_by === userId)
    .sort((a, b) => a.due_day - b.due_day || a.title.localeCompare(b.title));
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

// ==================== STRICT PER-USER SAVINGS GOALS ====================

export async function getSavingsGoalsByUser(
  userId: string
): Promise<SavingsGoalRecord[]> {
  const goals = await queryByField<SavingsGoalRecord>(
    C.savingsGoals,
    'user_id',
    userId
  );
  return goals
    .filter((gItem) => gItem.user_id === userId)
    .sort((a, b) => (a.created_at > b.created_at ? 1 : -1));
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

// ==================== STRICT PER-USER RECURRING AUTO-SYNC ====================

export async function syncRecurringExpensesForUser(userId: string): Promise<number> {
  const all = await queryByField<ExpenseRecord>(C.expenses, 'user_id', userId);
  const templates = all.filter(
    (e) => e.user_id === userId && Number(e.is_recurring) === 1 && !e.recurring_parent_id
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
            user_id: userId,
            created_by: userId,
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
