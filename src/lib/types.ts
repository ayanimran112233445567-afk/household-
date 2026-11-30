import type { ExpenseCategory, PaymentMethod } from './constants';

export type UserRole = 'Admin' | 'Member';

export interface UserRecord {
  user_id: string;
  name: string;
  email: string;
  auth_provider: 'email' | 'google';
  role: UserRole;
  family_id: string | null;
  avatar_color: string;
  created_at: string;
}

export interface FamilyRecord {
  family_id: string;
  family_name: string;
  monthly_budget: number;
  currency: string;
  invite_code: string;
  created_at: string;
}

export interface ExpenseRecord {
  expense_id: string;
  family_id: string;
  user_id: string;
  created_by: string;
  item_name: string;
  category: ExpenseCategory;
  amount: number;
  payment_method: PaymentMethod;
  expense_date: string;
  is_recurring: number; // 0 or 1 in SQLite
  recurring_parent_id: string | null;
  recurring_month: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseWithUser extends ExpenseRecord {
  paid_by_name: string;
  paid_by_color: string;
  created_by_name: string;
}

export interface AuthSessionPayload {
  user: UserRecord;
  family: FamilyRecord | null;
  members: UserRecord[];
}

export interface CategoryTotal {
  category: ExpenseCategory;
  total: number;
  count: number;
  percentage: number;
  color: string;
}

export interface MemberTotal {
  user_id: string;
  name: string;
  role: UserRole;
  avatar_color: string;
  total: number;
  count: number;
  percentage: number;
}

export interface AnalyticsSummary {
  daily: {
    date: string;
    total: number;
    count: number;
    items: ExpenseWithUser[];
  };
  weekly: {
    start: string;
    end: string;
    total: number;
    previousWeekTotal: number;
    count: number;
    days: { date: string; label: string; shortLabel: string; total: number; count: number }[];
    items: ExpenseWithUser[];
  };
  monthly: {
    month: string; // YYYY-MM
    total: number;
    budget: number;
    remaining: number;
    percentUsed: number;
    status: 'on_track' | 'warning' | 'over_budget';
    count: number;
    byCategory: CategoryTotal[];
    byMember: MemberTotal[];
    byPaymentMethod: { method: string; total: number; count: number }[];
    items: ExpenseWithUser[];
  };
  yearly: {
    year: number;
    total: number;
    monthlyAverage: number;
    monthlyBudget: number;
    count: number;
    highestMonth: { month: string; total: number } | null;
    months: {
      monthIndex: number;
      monthKey: string;
      label: string;
      total: number;
      budget: number;
      count: number;
    }[];
    byCategory: CategoryTotal[];
  };
  recurringCount: number;
  recurringMonthlyTotal: number;
  lastSyncedAt: string;
}
