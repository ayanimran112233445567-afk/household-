import {
  CATEGORY_META,
  EXPENSE_CATEGORIES,
  MONTH_NAMES,
  getTodayISO,
  getWeekBoundsMondayToSunday,
  type ExpenseCategory,
} from './constants';
import type {
  AnalyticsSummary,
  CategoryTotal,
  ExpenseWithUser,
  FamilyRecord,
  MemberTotal,
  UserRecord,
} from './types';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function buildCategoryTotals(items: ExpenseWithUser[]): CategoryTotal[] {
  const grandTotal = items.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const map = new Map<ExpenseCategory, { total: number; count: number }>();

  for (const cat of EXPENSE_CATEGORIES) {
    map.set(cat, { total: 0, count: 0 });
  }

  for (const item of items) {
    const cat = (EXPENSE_CATEGORIES.includes(item.category)
      ? item.category
      : 'Other') as ExpenseCategory;
    const entry = map.get(cat)!;
    entry.total += Number(item.amount || 0);
    entry.count += 1;
  }

  return Array.from(map.entries())
    .map(([category, val]) => ({
      category,
      total: round2(val.total),
      count: val.count,
      percentage: grandTotal > 0 ? round2((val.total / grandTotal) * 100) : 0,
      color: CATEGORY_META[category].color,
    }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
}

function buildMemberTotals(
  items: ExpenseWithUser[],
  members: UserRecord[]
): MemberTotal[] {
  const grandTotal = items.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const map = new Map<string, { total: number; count: number }>();

  for (const m of members) {
    map.set(m.user_id, { total: 0, count: 0 });
  }

  for (const item of items) {
    const existing = map.get(item.user_id) || { total: 0, count: 0 };
    existing.total += Number(item.amount || 0);
    existing.count += 1;
    map.set(item.user_id, existing);
  }

  return members
    .map((m) => {
      const stats = map.get(m.user_id) || { total: 0, count: 0 };
      return {
        user_id: m.user_id,
        name: m.name,
        role: m.role,
        avatar_color: m.avatar_color,
        total: round2(stats.total),
        count: stats.count,
        percentage: grandTotal > 0 ? round2((stats.total / grandTotal) * 100) : 0,
      };
    })
    .sort((a, b) => b.total - a.total);
}

export function computeAnalyticsSummary(params: {
  allExpenses: ExpenseWithUser[];
  family: FamilyRecord;
  members: UserRecord[];
  selectedDate?: string;
  selectedWeekDate?: string;
  selectedMonth?: string; // YYYY-MM
  selectedYear?: number;
}): AnalyticsSummary {
  const { allExpenses, family, members } = params;
  const today = getTodayISO();
  const targetDate = params.selectedDate || today;
  const targetWeekDate = params.selectedWeekDate || today;
  const targetMonth = params.selectedMonth || today.slice(0, 7);
  const targetYear = params.selectedYear || Number(today.slice(0, 4));

  // 1. Daily View
  const dailyItems = allExpenses.filter((e) => e.expense_date === targetDate);
  const dailyTotal = round2(dailyItems.reduce((s, e) => s + Number(e.amount), 0));

  // 2. Weekly View (Monday through Sunday)
  const weekBounds = getWeekBoundsMondayToSunday(targetWeekDate);
  const weeklyItems = allExpenses.filter(
    (e) => e.expense_date >= weekBounds.start && e.expense_date <= weekBounds.end
  );
  const weeklyTotal = round2(weeklyItems.reduce((s, e) => s + Number(e.amount), 0));

  // Previous week total for delta indicator
  const prevRefDate = new Date(`${weekBounds.start}T12:00:00`);
  prevRefDate.setDate(prevRefDate.getDate() - 7);
  const prevRefIso = `${prevRefDate.getFullYear()}-${String(
    prevRefDate.getMonth() + 1
  ).padStart(2, '0')}-${String(prevRefDate.getDate()).padStart(2, '0')}`;
  const prevWeekBounds = getWeekBoundsMondayToSunday(prevRefIso);
  const previousWeekTotal = round2(
    allExpenses
      .filter(
        (e) =>
          e.expense_date >= prevWeekBounds.start &&
          e.expense_date <= prevWeekBounds.end
      )
      .reduce((s, e) => s + Number(e.amount), 0)
  );

  const weeklyDays = weekBounds.days.map((d) => {
    const dayItems = weeklyItems.filter((e) => e.expense_date === d.date);
    return {
      ...d,
      total: round2(dayItems.reduce((s, e) => s + Number(e.amount), 0)),
      count: dayItems.length,
    };
  });

  // 3. Monthly View
  const monthlyItems = allExpenses.filter((e) =>
    e.expense_date.startsWith(targetMonth)
  );
  const monthlyTotal = round2(
    monthlyItems.reduce((s, e) => s + Number(e.amount), 0)
  );
  const budget = Number(family.monthly_budget || 0);
  const remaining = round2(budget - monthlyTotal);
  const percentUsed = budget > 0 ? round2((monthlyTotal / budget) * 100) : 0;
  const status: 'on_track' | 'warning' | 'over_budget' =
    budget > 0 && monthlyTotal > budget
      ? 'over_budget'
      : budget > 0 && percentUsed >= 80
      ? 'warning'
      : 'on_track';

  const paymentMap = new Map<string, { total: number; count: number }>();
  for (const item of monthlyItems) {
    const prev = paymentMap.get(item.payment_method) || { total: 0, count: 0 };
    prev.total += Number(item.amount);
    prev.count += 1;
    paymentMap.set(item.payment_method, prev);
  }
  const byPaymentMethod = Array.from(paymentMap.entries())
    .map(([method, val]) => ({
      method,
      total: round2(val.total),
      count: val.count,
    }))
    .sort((a, b) => b.total - a.total);

  // 4. Yearly View (Jan - Dec)
  const yearPrefix = `${targetYear}-`;
  const yearlyItems = allExpenses.filter((e) => e.expense_date.startsWith(yearPrefix));
  const yearlyTotal = round2(yearlyItems.reduce((s, e) => s + Number(e.amount), 0));

  const months = MONTH_NAMES.map((label, idx) => {
    const monthKey = `${targetYear}-${String(idx + 1).padStart(2, '0')}`;
    const mItems = yearlyItems.filter((e) => e.expense_date.startsWith(monthKey));
    const total = round2(mItems.reduce((s, e) => s + Number(e.amount), 0));
    return {
      monthIndex: idx,
      monthKey,
      label,
      total,
      budget,
      count: mItems.length,
    };
  });

  const activeMonths = months.filter((m) => m.total > 0);
  const monthlyAverage =
    activeMonths.length > 0 ? round2(yearlyTotal / activeMonths.length) : 0;

  let highestMonth: { month: string; total: number } | null = null;
  for (const m of months) {
    if (m.total > 0 && (!highestMonth || m.total > highestMonth.total)) {
      highestMonth = { month: m.label, total: m.total };
    }
  }

  // Recurring templates summary
  const recurringTemplates = allExpenses.filter(
    (e) => e.is_recurring === 1 && !e.recurring_parent_id
  );
  const recurringMonthlyTotal = round2(
    recurringTemplates.reduce((s, e) => s + Number(e.amount), 0)
  );

  return {
    daily: {
      date: targetDate,
      total: dailyTotal,
      count: dailyItems.length,
      items: dailyItems,
    },
    weekly: {
      start: weekBounds.start,
      end: weekBounds.end,
      total: weeklyTotal,
      previousWeekTotal,
      count: weeklyItems.length,
      days: weeklyDays,
      items: weeklyItems,
    },
    monthly: {
      month: targetMonth,
      total: monthlyTotal,
      budget,
      remaining,
      percentUsed,
      status,
      count: monthlyItems.length,
      byCategory: buildCategoryTotals(monthlyItems),
      byMember: buildMemberTotals(monthlyItems, members),
      byPaymentMethod,
      items: monthlyItems,
    },
    yearly: {
      year: targetYear,
      total: yearlyTotal,
      monthlyAverage,
      monthlyBudget: budget,
      count: yearlyItems.length,
      highestMonth,
      months,
      byCategory: buildCategoryTotals(yearlyItems),
    },
    recurringCount: recurringTemplates.length,
    recurringMonthlyTotal,
    lastSyncedAt: new Date().toISOString(),
  };
}
