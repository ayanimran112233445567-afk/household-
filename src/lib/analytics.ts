import {
  CATEGORY_META,
  EXPENSE_CATEGORIES,
  MONTH_NAMES,
  formatCurrency,
  getTodayISO,
  getWeekBoundsMondayToSunday,
  type ExpenseCategory,
} from './constants';
import type {
  AnalyticsSummary,
  CategoryTotal,
  ExecutiveInsight,
  ExpenseWithUser,
  FamilyRecord,
  MemberTotal,
  UserRecord,
} from './types';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function shiftDateISO(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  let y = Number(yStr);
  let m = Number(mStr) - 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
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
  const currency = family.currency;

  // 1. Daily View
  const dailyItems = allExpenses.filter((e) => e.expense_date === targetDate);
  const dailyTotal = round2(dailyItems.reduce((s, e) => s + Number(e.amount), 0));
  const prevDayDate = shiftDateISO(targetDate, -1);
  const previousDayTotal = round2(
    allExpenses
      .filter((e) => e.expense_date === prevDayDate)
      .reduce((s, e) => s + Number(e.amount), 0)
  );

  // 2. Weekly View (Monday through Sunday)
  const weekBounds = getWeekBoundsMondayToSunday(targetWeekDate);
  const weeklyItems = allExpenses.filter(
    (e) => e.expense_date >= weekBounds.start && e.expense_date <= weekBounds.end
  );
  const weeklyTotal = round2(weeklyItems.reduce((s, e) => s + Number(e.amount), 0));

  const prevWeekBounds = getWeekBoundsMondayToSunday(shiftDateISO(weekBounds.start, -7));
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
  const prevMonthKey = getPreviousMonthKey(targetMonth);
  const previousMonthTotal = round2(
    allExpenses
      .filter((e) => e.expense_date.startsWith(prevMonthKey))
      .reduce((s, e) => s + Number(e.amount), 0)
  );
  const monthOverMonthChangePct =
    previousMonthTotal > 0
      ? round2(((monthlyTotal - previousMonthTotal) / previousMonthTotal) * 100)
      : 0;

  const budget = Number(family.monthly_budget || 0);
  const remaining = round2(budget - monthlyTotal);
  const percentUsed = budget > 0 ? round2((monthlyTotal / budget) * 100) : 0;
  const status: 'on_track' | 'warning' | 'over_budget' =
    budget > 0 && monthlyTotal > budget
      ? 'over_budget'
      : budget > 0 && percentUsed >= 80
      ? 'warning'
      : 'on_track';

  const [mYear, mNum] = targetMonth.split('-').map(Number);
  const daysInMonth = new Date(mYear, mNum, 0).getDate();
  const isCurrentMonth = targetMonth === today.slice(0, 7);
  const daysElapsed = isCurrentMonth
    ? Math.max(1, Number(today.slice(8, 10)))
    : targetMonth < today.slice(0, 7)
    ? daysInMonth
    : 1;
  const daysRemaining = isCurrentMonth ? Math.max(0, daysInMonth - daysElapsed) : 0;
  const monthlyDailyAvg = round2(monthlyTotal / daysElapsed);
  const safeDailySpend =
    daysRemaining > 0 && remaining > 0 ? round2(remaining / daysRemaining) : 0;
  const projectedMonthTotal = isCurrentMonth
    ? round2(monthlyDailyAvg * daysInMonth)
    : monthlyTotal;

  // Day-by-day timeline for the selected month
  let cumulative = 0;
  const dailyTimeline: {
    day: number;
    date: string;
    label: string;
    total: number;
    cumulative: number;
  }[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dateIso = `${targetMonth}-${String(day).padStart(2, '0')}`;
    if (isCurrentMonth && dateIso > today) break;
    const daySum = round2(
      monthlyItems
        .filter((e) => e.expense_date === dateIso)
        .reduce((s, e) => s + Number(e.amount), 0)
    );
    cumulative = round2(cumulative + daySum);
    dailyTimeline.push({
      day,
      date: dateIso,
      label: `${day} ${MONTH_NAMES[mNum - 1] || ''}`,
      total: daySum,
      cumulative,
    });
  }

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
      percentage: monthlyTotal > 0 ? round2((val.total / monthlyTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const monthlyByCategory = buildCategoryTotals(monthlyItems);
  const monthlyByMember = buildMemberTotals(monthlyItems, members);

  // 4. Yearly View (Jan - Dec)
  const yearPrefix = `${targetYear}-`;
  const yearlyItems = allExpenses.filter((e) => e.expense_date.startsWith(yearPrefix));
  const yearlyTotal = round2(yearlyItems.reduce((s, e) => s + Number(e.amount), 0));
  const prevYearPrefix = `${targetYear - 1}-`;
  const previousYearTotal = round2(
    allExpenses
      .filter((e) => e.expense_date.startsWith(prevYearPrefix))
      .reduce((s, e) => s + Number(e.amount), 0)
  );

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
      variance: round2(budget - total),
      count: mItems.length,
    };
  });

  const activeMonths = months.filter((m) => m.total > 0);
  const monthlyAverage =
    activeMonths.length > 0 ? round2(yearlyTotal / activeMonths.length) : 0;
  const annualBudget = round2(budget * (activeMonths.length || 12));
  const annualSavings = round2(annualBudget - yearlyTotal);

  let highestMonth: { month: string; total: number } | null = null;
  let lowestMonth: { month: string; total: number } | null = null;
  for (const m of activeMonths) {
    if (!highestMonth || m.total > highestMonth.total) {
      highestMonth = { month: m.label, total: m.total };
    }
    if (!lowestMonth || m.total < lowestMonth.total) {
      lowestMonth = { month: m.label, total: m.total };
    }
  }

  // 5. All-Time Summary
  const allTimeTotal = round2(
    allExpenses.reduce((s, e) => s + Number(e.amount || 0), 0)
  );
  const allTimeCategories = buildCategoryTotals(allExpenses);
  const allTimeMembers = buildMemberTotals(allExpenses, members);
  let earliestDate: string | null = null;
  let latestDate: string | null = null;
  for (const e of allExpenses) {
    if (!earliestDate || e.expense_date < earliestDate) earliestDate = e.expense_date;
    if (!latestDate || e.expense_date > latestDate) latestDate = e.expense_date;
  }

  // 6. Rolling Last-30-Days Time-to-Time Trend
  const recent30DaysTrend: {
    date: string;
    shortDate: string;
    total: number;
    count: number;
  }[] = [];
  for (let i = 29; i >= 0; i--) {
    const dIso = shiftDateISO(today, -i);
    const items = allExpenses.filter((e) => e.expense_date === dIso);
    const [, mm, dd] = dIso.split('-');
    recent30DaysTrend.push({
      date: dIso,
      shortDate: `${Number(dd)} ${MONTH_NAMES[Number(mm) - 1]}`,
      total: round2(items.reduce((s, e) => s + Number(e.amount), 0)),
      count: items.length,
    });
  }

  // 7. Recurring templates summary
  const recurringTemplates = allExpenses.filter(
    (e) => e.is_recurring === 1 && !e.recurring_parent_id
  );
  const recurringMonthlyTotal = round2(
    recurringTemplates.reduce((s, e) => s + Number(e.amount), 0)
  );

  // 8. Plain-Language Executive Insights (explains every key signal clearly)
  const insights: ExecutiveInsight[] = [];

  if (status === 'over_budget') {
    insights.push({
      id: 'budget-over',
      tone: 'danger',
      title: 'Monthly Budget Exceeded',
      description: `You have spent ${formatCurrency(
        Math.abs(remaining),
        currency
      )} above your ${formatCurrency(
        budget,
        currency
      )} monthly limit. Review non-essential categories like Shopping or Dining to rebalance.`,
    });
  } else if (status === 'warning') {
    insights.push({
      id: 'budget-warn',
      tone: 'warning',
      title: 'Approaching Monthly Limit',
      description: `${percentUsed.toFixed(0)}% of your budget is used. Keep daily spending under ${formatCurrency(
        safeDailySpend,
        currency
      )}/day for the remaining ${daysRemaining} days to finish on target.`,
    });
  } else {
    insights.push({
      id: 'budget-ok',
      tone: 'positive',
      title: 'Healthy Budget Pace',
      description: `You still have ${formatCurrency(
        remaining,
        currency
      )} remaining (${(100 - percentUsed).toFixed(0)}% free). Your safe daily allowance is ${formatCurrency(
        safeDailySpend || monthlyDailyAvg,
        currency
      )}/day.`,
    });
  }

  if (monthlyByCategory[0]) {
    const topCat = monthlyByCategory[0];
    insights.push({
      id: 'top-category',
      tone: 'info',
      title: `Top Category: ${topCat.category}`,
      description: `${topCat.category} accounts for ${topCat.percentage.toFixed(
        1
      )}% (${formatCurrency(topCat.total, currency)}) of ${targetMonth} spending across ${
        topCat.count
      } entries.`,
    });
  }

  if (previousMonthTotal > 0) {
    const dir = monthOverMonthChangePct <= 0 ? 'lower' : 'higher';
    insights.push({
      id: 'mom-compare',
      tone: monthOverMonthChangePct <= 0 ? 'positive' : 'warning',
      title: `${Math.abs(monthOverMonthChangePct).toFixed(1)}% ${dir} than ${prevMonthKey}`,
      description: `Last month (${prevMonthKey}) totaled ${formatCurrency(
        previousMonthTotal,
        currency
      )}, compared to ${formatCurrency(monthlyTotal, currency)} in ${targetMonth}.`,
    });
  }

  if (recurringTemplates.length > 0 && budget > 0) {
    const fixedPct = round2((recurringMonthlyTotal / budget) * 100);
    insights.push({
      id: 'recurring-share',
      tone: 'info',
      title: `Fixed Recurring Bills (${fixedPct.toFixed(0)}% of Budget)`,
      description: `${recurringTemplates.length} auto-logged monthly bills total ${formatCurrency(
        recurringMonthlyTotal,
        currency
      )}/mo, leaving ${formatCurrency(
        Math.max(0, budget - recurringMonthlyTotal),
        currency
      )} for flexible daily expenses.`,
    });
  }

  return {
    daily: {
      date: targetDate,
      total: dailyTotal,
      previousDayTotal,
      count: dailyItems.length,
      items: dailyItems,
      byCategory: buildCategoryTotals(dailyItems),
    },
    weekly: {
      start: weekBounds.start,
      end: weekBounds.end,
      total: weeklyTotal,
      previousWeekTotal,
      dailyAverage: round2(weeklyTotal / 7),
      count: weeklyItems.length,
      days: weeklyDays,
      items: weeklyItems,
      byCategory: buildCategoryTotals(weeklyItems),
    },
    monthly: {
      month: targetMonth,
      total: monthlyTotal,
      previousMonthTotal,
      monthOverMonthChangePct,
      budget,
      remaining,
      percentUsed,
      daysElapsed,
      daysInMonth,
      daysRemaining,
      dailyAverage: monthlyDailyAvg,
      safeDailySpend,
      projectedMonthTotal,
      status,
      count: monthlyItems.length,
      byCategory: monthlyByCategory,
      byMember: monthlyByMember,
      byPaymentMethod,
      dailyTimeline,
      items: monthlyItems,
    },
    yearly: {
      year: targetYear,
      total: yearlyTotal,
      previousYearTotal,
      monthlyAverage,
      monthlyBudget: budget,
      annualBudget,
      annualSavings,
      count: yearlyItems.length,
      highestMonth,
      lowestMonth,
      months,
      byCategory: buildCategoryTotals(yearlyItems),
      byMember: buildMemberTotals(yearlyItems, members),
    },
    allTime: {
      total: allTimeTotal,
      count: allExpenses.length,
      earliestDate,
      latestDate,
      averageTransaction:
        allExpenses.length > 0 ? round2(allTimeTotal / allExpenses.length) : 0,
      topCategory: allTimeCategories[0] || null,
      topMember: allTimeMembers[0] || null,
    },
    recent30DaysTrend,
    insights,
    recurringCount: recurringTemplates.length,
    recurringMonthlyTotal,
    lastSyncedAt: new Date().toISOString(),
  };
}
