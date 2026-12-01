import type {
  ExpenseCategory,
  PaymentMethod,
  TransactionCategory,
  TransactionType,
} from './constants';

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
  transaction_type: TransactionType;
  item_name: string;
  category: TransactionCategory;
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

export interface CategoryBudgetRecord {
  budget_id: string;
  family_id: string;
  user_id: string;
  category: ExpenseCategory;
  monthly_limit: number;
  updated_at: string;
}

export interface CategoryBudgetStatus {
  category: ExpenseCategory;
  limit: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  status: 'ok' | 'warning' | 'exceeded';
  color: string;
}

export interface BillReminderRecord {
  bill_id: string;
  family_id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  payment_method: PaymentMethod;
  due_day: number; // 1..28
  last_paid_month: string | null; // YYYY-MM
  created_by: string;
  created_at: string;
}

export interface SavingsGoalRecord {
  goal_id: string;
  family_id: string;
  user_id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  category_tag: string;
  created_at: string;
  updated_at: string;
}

export interface AuthSessionPayload {
  user: UserRecord;
  family: FamilyRecord | null;
  members: UserRecord[];
}

export interface CategoryTotal {
  category: string;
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

export interface PaymentMethodTotal {
  method: string;
  total: number;
  count: number;
  percentage: number;
}

export interface ExecutiveInsight {
  id: string;
  tone: 'positive' | 'warning' | 'danger' | 'info';
  title: string;
  description: string;
}

export interface DayStripItem {
  date: string;
  dayNum: number;
  weekdayShort: string;
  monthShort: string;
  total: number;
  income: number;
  count: number;
  isSelected: boolean;
  isToday: boolean;
}

export interface IncomeVsExpenseMonth {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  savings: number;
}

export interface RangeAnalytics {
  preset: string;
  label: string;
  start: string;
  end: string;
  daySpan: number;
  total: number; // total expenses in range
  incomeTotal: number;
  netBalance: number;
  previousPeriodTotal: number;
  changePct: number;
  dailyAverage: number;
  averageTransaction: number;
  count: number;
  highestItem: ExpenseWithUser | null;
  byCategory: CategoryTotal[];
  byMember: MemberTotal[];
  byPaymentMethod: PaymentMethodTotal[];
  bucketMode: 'day' | 'month';
  timeline: {
    key: string;
    label: string;
    date: string;
    total: number;
    income: number;
    count: number;
  }[];
  items: ExpenseWithUser[];
}

export interface AnalyticsSummary {
  range: RangeAnalytics;
  last6MonthsIncomeVsExpense: IncomeVsExpenseMonth[];
  categoryBudgets: CategoryBudgetStatus[];
  exceededCategoriesCount: number;
  savingsSummary: {
    goalsTotalSaved: number;
    goalsTotalTarget: number;
    overallPercent: number;
    monthlyNetSavings: number;
    combinedSavings: number;
  };
  daily: {
    date: string;
    total: number;
    incomeTotal: number;
    previousDayTotal: number;
    changePct: number;
    averageItem: number;
    highestItem: ExpenseWithUser | null;
    shareOfMonthBudgetPct: number;
    count: number;
    items: ExpenseWithUser[];
    byCategory: CategoryTotal[];
    byMember: MemberTotal[];
    byPaymentMethod: PaymentMethodTotal[];
    dayStrip: DayStripItem[];
  };
  weekly: {
    start: string;
    end: string;
    total: number;
    incomeTotal: number;
    previousWeekTotal: number;
    changePct: number;
    dailyAverage: number;
    highestDay: { date: string; label: string; total: number } | null;
    count: number;
    days: { date: string; label: string; shortLabel: string; total: number; count: number }[];
    items: ExpenseWithUser[];
    byCategory: CategoryTotal[];
    byMember: MemberTotal[];
    byPaymentMethod: PaymentMethodTotal[];
  };
  monthly: {
    month: string; // YYYY-MM
    total: number; // expenses
    incomeTotal: number; // income
    remainingBalance: number; // income - expenses
    savingsRatePct: number;
    previousMonthTotal: number;
    monthOverMonthChangePct: number;
    budget: number;
    remaining: number; // budget - expenses
    percentUsed: number;
    daysElapsed: number;
    daysInMonth: number;
    daysRemaining: number;
    dailyAverage: number;
    safeDailySpend: number;
    projectedMonthTotal: number;
    status: 'on_track' | 'warning' | 'over_budget'; // <75% on_track, 75-89.9% warning (yellow), >=90% over_budget (red)
    count: number;
    byCategory: CategoryTotal[];
    byMember: MemberTotal[];
    byPaymentMethod: PaymentMethodTotal[];
    dailyTimeline: {
      day: number;
      date: string;
      label: string;
      weekdayShort: string;
      total: number;
      income: number;
      count: number;
      cumulative: number;
    }[];
    items: ExpenseWithUser[];
  };
  yearly: {
    year: number;
    total: number;
    incomeTotal: number;
    previousYearTotal: number;
    monthlyAverage: number;
    monthlyBudget: number;
    annualBudget: number;
    annualSavings: number;
    count: number;
    highestMonth: { month: string; total: number } | null;
    lowestMonth: { month: string; total: number } | null;
    months: {
      monthIndex: number;
      monthKey: string;
      label: string;
      total: number;
      income: number;
      budget: number;
      variance: number;
      count: number;
    }[];
    byCategory: CategoryTotal[];
    byMember: MemberTotal[];
    byPaymentMethod: PaymentMethodTotal[];
  };
  allTime: {
    total: number;
    incomeTotal: number;
    count: number;
    earliestDate: string | null;
    latestDate: string | null;
    averageTransaction: number;
    topCategory: CategoryTotal | null;
    topMember: MemberTotal | null;
  };
  recent30DaysTrend: {
    date: string;
    shortDate: string;
    total: number;
    count: number;
  }[];
  insights: ExecutiveInsight[];
  recurringCount: number;
  recurringMonthlyTotal: number;
  lastSyncedAt: string;
}
