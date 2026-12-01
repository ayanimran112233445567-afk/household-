import {
  CATEGORY_META,
  DATE_RANGE_PRESETS,
  DEFAULT_CATEGORY_BUDGETS,
  EXPENSE_CATEGORIES,
  MONTH_NAMES,
  computeDateRangeFromPreset,
  formatCurrency,
  getTodayISO,
  getWeekBoundsMondayToSunday,
  type DateRangePresetKey,
  type ExpenseCategory,
} from './constants';
import type {
  AnalyticsSummary,
  CategoryBudgetRecord,
  CategoryBudgetStatus,
  CategoryTotal,
  DayStripItem,
  ExecutiveInsight,
  ExpenseWithUser,
  FamilyRecord,
  IncomeVsExpenseMonth,
  MemberTotal,
  PaymentMethodTotal,
  RangeAnalytics,
  SavingsGoalRecord,
  UserRecord,
} from './types';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function isIncome(e: ExpenseWithUser): boolean {
  return e.transaction_type === 'income';
}

function isExpense(e: ExpenseWithUser): boolean {
  return e.transaction_type !== 'income';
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
  const expenseOnly = items.filter(isExpense);
  const grandTotal = expenseOnly.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const map = new Map<string, { total: number; count: number }>();

  for (const item of expenseOnly) {
    const cat = item.category || 'Miscellaneous';
    const entry = map.get(cat) || { total: 0, count: 0 };
    entry.total += Number(item.amount || 0);
    entry.count += 1;
    map.set(cat, entry);
  }

  return Array.from(map.entries())
    .map(([category, val]) => ({
      category,
      total: round2(val.total),
      count: val.count,
      percentage: grandTotal > 0 ? round2((val.total / grandTotal) * 100) : 0,
      color: CATEGORY_META[category]?.color || '#64748b',
    }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
}

function buildMemberTotals(
  items: ExpenseWithUser[],
  members: UserRecord[]
): MemberTotal[] {
  const expenseOnly = items.filter(isExpense);
  const grandTotal = expenseOnly.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const map = new Map<string, { total: number; count: number }>();

  for (const m of members) {
    map.set(m.user_id, { total: 0, count: 0 });
  }

  for (const item of expenseOnly) {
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

function buildPaymentMethodTotals(items: ExpenseWithUser[]): PaymentMethodTotal[] {
  const expenseOnly = items.filter(isExpense);
  const grandTotal = expenseOnly.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const map = new Map<string, { total: number; count: number }>();
  for (const item of expenseOnly) {
    const prev = map.get(item.payment_method) || { total: 0, count: 0 };
    prev.total += Number(item.amount || 0);
    prev.count += 1;
    map.set(item.payment_method, prev);
  }
  return Array.from(map.entries())
    .map(([method, val]) => ({
      method,
      total: round2(val.total),
      count: val.count,
      percentage: grandTotal > 0 ? round2((val.total / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function computeAnalyticsSummary(params: {
  allExpenses: ExpenseWithUser[];
  family: FamilyRecord;
  members: UserRecord[];
  categoryBudgets?: CategoryBudgetRecord[];
  savingsGoals?: SavingsGoalRecord[];
  selectedDate?: string;
  selectedWeekDate?: string;
  selectedMonth?: string; // YYYY-MM
  selectedYear?: number;
  rangePreset?: string;
  rangeStart?: string;
  rangeEnd?: string;
}): AnalyticsSummary {
  const { allExpenses, family, members } = params;
  const today = getTodayISO();
  const targetDate = params.selectedDate || today;
  const targetWeekDate = params.selectedWeekDate || today;
  const targetMonth = params.selectedMonth || today.slice(0, 7);
  const targetYear = params.selectedYear || Number(today.slice(0, 4));
  const currency = family.currency;
  const budget = Number(family.monthly_budget || 0);

  // Pre-index totals by date (separating expense vs income)
  const byDateMap = new Map<string, { expense: number; income: number; count: number }>();
  for (const e of allExpenses) {
    const cur = byDateMap.get(e.expense_date) || { expense: 0, income: 0, count: 0 };
    if (isIncome(e)) {
      cur.income += Number(e.amount || 0);
    } else {
      cur.expense += Number(e.amount || 0);
    }
    cur.count += 1;
    byDateMap.set(e.expense_date, cur);
  }

  // 1. Daily View
  const dailyItems = allExpenses.filter((e) => e.expense_date === targetDate);
  const dailyExpenses = dailyItems.filter(isExpense);
  const dailyTotal = round2(dailyExpenses.reduce((s, e) => s + Number(e.amount), 0));
  const dailyIncomeTotal = round2(
    dailyItems.filter(isIncome).reduce((s, e) => s + Number(e.amount), 0)
  );
  const prevDayDate = shiftDateISO(targetDate, -1);
  const previousDayTotal = round2(byDateMap.get(prevDayDate)?.expense || 0);
  const dailyChangePct =
    previousDayTotal > 0
      ? round2(((dailyTotal - previousDayTotal) / previousDayTotal) * 100)
      : dailyTotal > 0
      ? 100
      : 0;
  const dailyAverageItem =
    dailyExpenses.length > 0 ? round2(dailyTotal / dailyExpenses.length) : 0;
  let dailyHighestItem: ExpenseWithUser | null = null;
  for (const item of dailyExpenses) {
    if (!dailyHighestItem || Number(item.amount) > Number(dailyHighestItem.amount)) {
      dailyHighestItem = item;
    }
  }
  const shareOfMonthBudgetPct =
    budget > 0 ? round2((dailyTotal / budget) * 100) : 0;

  // 14-day interactive ribbon
  const dayStrip: DayStripItem[] = [];
  const endOffset =
    targetDate >= today
      ? 0
      : Math.min(
          3,
          Math.floor(
            (new Date(`${today}T12:00:00`).getTime() -
              new Date(`${targetDate}T12:00:00`).getTime()) /
              86400000
          )
        );
  const anchorEnd = shiftDateISO(targetDate, endOffset);
  for (let i = 13; i >= 0; i--) {
    const dIso = shiftDateISO(anchorEnd, -i);
    const dObj = new Date(`${dIso}T12:00:00`);
    const stats = byDateMap.get(dIso) || { expense: 0, income: 0, count: 0 };
    dayStrip.push({
      date: dIso,
      dayNum: dObj.getDate(),
      weekdayShort: WEEKDAY_SHORT[dObj.getDay()],
      monthShort: MONTH_NAMES[dObj.getMonth()],
      total: round2(stats.expense),
      income: round2(stats.income),
      count: stats.count,
      isSelected: dIso === targetDate,
      isToday: dIso === today,
    });
  }

  // 2. Weekly View (Mon–Sun)
  const weekBounds = getWeekBoundsMondayToSunday(targetWeekDate);
  const weeklyItems = allExpenses.filter(
    (e) => e.expense_date >= weekBounds.start && e.expense_date <= weekBounds.end
  );
  const weeklyTotal = round2(
    weeklyItems.filter(isExpense).reduce((s, e) => s + Number(e.amount), 0)
  );
  const weeklyIncomeTotal = round2(
    weeklyItems.filter(isIncome).reduce((s, e) => s + Number(e.amount), 0)
  );

  const prevWeekBounds = getWeekBoundsMondayToSunday(shiftDateISO(weekBounds.start, -7));
  const previousWeekTotal = round2(
    allExpenses
      .filter(
        (e) =>
          isExpense(e) &&
          e.expense_date >= prevWeekBounds.start &&
          e.expense_date <= prevWeekBounds.end
      )
      .reduce((s, e) => s + Number(e.amount), 0)
  );
  const weeklyChangePct =
    previousWeekTotal > 0
      ? round2(((weeklyTotal - previousWeekTotal) / previousWeekTotal) * 100)
      : 0;

  const weeklyDays = weekBounds.days.map((d) => {
    const dayExps = weeklyItems.filter((e) => e.expense_date === d.date && isExpense(e));
    return {
      ...d,
      total: round2(dayExps.reduce((s, e) => s + Number(e.amount), 0)),
      count: dayExps.length,
    };
  });

  let highestWeekDay: { date: string; label: string; total: number } | null = null;
  for (const d of weeklyDays) {
    if (d.total > 0 && (!highestWeekDay || d.total > highestWeekDay.total)) {
      highestWeekDay = { date: d.date, label: d.label, total: d.total };
    }
  }

  // 3. Monthly View (Exact 75% yellow & 90% red thresholds!)
  const monthlyItems = allExpenses.filter((e) =>
    e.expense_date.startsWith(targetMonth)
  );
  const monthlyTotal = round2(
    monthlyItems.filter(isExpense).reduce((s, e) => s + Number(e.amount), 0)
  );
  const monthlyIncomeTotal = round2(
    monthlyItems.filter(isIncome).reduce((s, e) => s + Number(e.amount), 0)
  );
  const monthlyRemainingBalance = round2(monthlyIncomeTotal - monthlyTotal);
  const savingsRatePct =
    monthlyIncomeTotal > 0
      ? round2(((monthlyIncomeTotal - monthlyTotal) / monthlyIncomeTotal) * 100)
      : 0;

  const prevMonthKey = getPreviousMonthKey(targetMonth);
  const previousMonthTotal = round2(
    allExpenses
      .filter((e) => isExpense(e) && e.expense_date.startsWith(prevMonthKey))
      .reduce((s, e) => s + Number(e.amount), 0)
  );
  const monthOverMonthChangePct =
    previousMonthTotal > 0
      ? round2(((monthlyTotal - previousMonthTotal) / previousMonthTotal) * 100)
      : 0;

  const remaining = round2(budget - monthlyTotal);
  const percentUsed = budget > 0 ? round2((monthlyTotal / budget) * 100) : 0;
  // Requirement #1: Yellow at 75%, Red at 90%
  const status: 'on_track' | 'warning' | 'over_budget' =
    budget > 0 && percentUsed >= 90
      ? 'over_budget'
      : budget > 0 && percentUsed >= 75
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

  let cumulative = 0;
  const dailyTimeline: AnalyticsSummary['monthly']['dailyTimeline'] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dateIso = `${targetMonth}-${String(day).padStart(2, '0')}`;
    const dObj = new Date(`${dateIso}T12:00:00`);
    const stats = byDateMap.get(dateIso) || { expense: 0, income: 0, count: 0 };
    const daySum = round2(stats.expense);
    cumulative = round2(cumulative + daySum);
    dailyTimeline.push({
      day,
      date: dateIso,
      label: `${day} ${MONTH_NAMES[mNum - 1] || ''}`,
      weekdayShort: WEEKDAY_SHORT[dObj.getDay()],
      total: daySum,
      income: round2(stats.income),
      count: stats.count,
      cumulative,
    });
  }

  const monthlyByCategory = buildCategoryTotals(monthlyItems);
  const monthlyByMember = buildMemberTotals(monthlyItems, members);
  const monthlyByPaymentMethod = buildPaymentMethodTotals(monthlyItems);

  // 3B. Category-wise Monthly Budget Limits & Exceeded Alerts (Requirement #3)
  const budgetLookup = new Map<string, number>();
  for (const cat of EXPENSE_CATEGORIES) {
    budgetLookup.set(cat, DEFAULT_CATEGORY_BUDGETS[cat]);
  }
  for (const rec of params.categoryBudgets || []) {
    budgetLookup.set(rec.category, Number(rec.monthly_limit || 0));
  }

  const categoryBudgets: CategoryBudgetStatus[] = EXPENSE_CATEGORIES.map((cat) => {
    const limit = round2(budgetLookup.get(cat) ?? 0);
    const spent = round2(
      monthlyItems
        .filter((e) => isExpense(e) && e.category === cat)
        .reduce((s, e) => s + Number(e.amount || 0), 0)
    );
    const catRemaining = round2(limit - spent);
    const pct = limit > 0 ? round2((spent / limit) * 100) : 0;
    const catStatus: 'ok' | 'warning' | 'exceeded' =
      limit > 0 && spent > limit
        ? 'exceeded'
        : limit > 0 && pct >= 75
        ? 'warning'
        : 'ok';
    return {
      category: cat as ExpenseCategory,
      limit,
      spent,
      remaining: catRemaining,
      percentUsed: pct,
      status: catStatus,
      color: CATEGORY_META[cat]?.color || '#0d9488',
    };
  });
  const exceededCategoriesCount = categoryBudgets.filter(
    (b) => b.status === 'exceeded'
  ).length;

  // 3C. Last 6 Months Income vs Expenses Bar Chart (Requirement #4)
  const last6MonthsIncomeVsExpense: IncomeVsExpenseMonth[] = [];
  const [refY, refM] = targetMonth.split('-').map(Number);
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(refY, refM - 1 - offset, 1);
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = `${MONTH_NAMES[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
    const mTxns = allExpenses.filter((e) => e.expense_date.startsWith(mk));
    const inc = round2(mTxns.filter(isIncome).reduce((s, e) => s + Number(e.amount), 0));
    const exp = round2(mTxns.filter(isExpense).reduce((s, e) => s + Number(e.amount), 0));
    last6MonthsIncomeVsExpense.push({
      monthKey: mk,
      label,
      income: inc,
      expense: exp,
      savings: round2(inc - exp),
    });
  }

  // 3D. Family Savings Goals Summary (Requirement #1 & #6)
  const goals = params.savingsGoals || [];
  const goalsTotalSaved = round2(
    goals.reduce((s, g) => s + Number(g.current_amount || 0), 0)
  );
  const goalsTotalTarget = round2(
    goals.reduce((s, g) => s + Number(g.target_amount || 0), 0)
  );
  const overallGoalPct =
    goalsTotalTarget > 0 ? round2((goalsTotalSaved / goalsTotalTarget) * 100) : 0;
  const monthlyNetSavings = round2(Math.max(0, monthlyIncomeTotal - monthlyTotal));

  // 4. Yearly View
  const yearPrefix = `${targetYear}-`;
  const yearlyItems = allExpenses.filter((e) => e.expense_date.startsWith(yearPrefix));
  const yearlyTotal = round2(
    yearlyItems.filter(isExpense).reduce((s, e) => s + Number(e.amount), 0)
  );
  const yearlyIncomeTotal = round2(
    yearlyItems.filter(isIncome).reduce((s, e) => s + Number(e.amount), 0)
  );
  const prevYearPrefix = `${targetYear - 1}-`;
  const previousYearTotal = round2(
    allExpenses
      .filter((e) => isExpense(e) && e.expense_date.startsWith(prevYearPrefix))
      .reduce((s, e) => s + Number(e.amount), 0)
  );

  const months = MONTH_NAMES.map((label, idx) => {
    const monthKey = `${targetYear}-${String(idx + 1).padStart(2, '0')}`;
    const mItems = yearlyItems.filter((e) => e.expense_date.startsWith(monthKey));
    const total = round2(
      mItems.filter(isExpense).reduce((s, e) => s + Number(e.amount), 0)
    );
    const inc = round2(
      mItems.filter(isIncome).reduce((s, e) => s + Number(e.amount), 0)
    );
    return {
      monthIndex: idx,
      monthKey,
      label,
      total,
      income: inc,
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
  const allTimeExpenses = allExpenses.filter(isExpense);
  const allTimeTotal = round2(
    allTimeExpenses.reduce((s, e) => s + Number(e.amount || 0), 0)
  );
  const allTimeIncomeTotal = round2(
    allExpenses.filter(isIncome).reduce((s, e) => s + Number(e.amount || 0), 0)
  );
  const allTimeCategories = buildCategoryTotals(allExpenses);
  const allTimeMembers = buildMemberTotals(allExpenses, members);
  let earliestDate: string | null = null;
  let latestDate: string | null = null;
  for (const e of allExpenses) {
    if (!earliestDate || e.expense_date < earliestDate) earliestDate = e.expense_date;
    if (!latestDate || e.expense_date > latestDate) latestDate = e.expense_date;
  }

  // 5B. Global Financial Range Preset Analytics (0D, 7D, MTD, 30D, QTD, 90D, 6M, YTD, 1Y, ALL, CUSTOM)
  const rangePreset = (params.rangePreset || 'MTD') as DateRangePresetKey;
  let effStart = params.rangeStart || '';
  let effEnd = params.rangeEnd || '';
  let rangeLabel = 'Custom Range';

  if (rangePreset !== 'CUSTOM') {
    const presetMeta = DATE_RANGE_PRESETS.find((p) => p.key === rangePreset);
    if (presetMeta) {
      rangeLabel = presetMeta.fullName;
      const computed = computeDateRangeFromPreset(presetMeta.key, today);
      effStart = computed.start;
      effEnd = computed.end;
    }
  } else if (effStart || effEnd) {
    rangeLabel = `${effStart || earliestDate || '...'} to ${effEnd || today}`;
  }

  const rangeItems = allExpenses.filter((e) => {
    if (effStart && e.expense_date < effStart) return false;
    if (effEnd && e.expense_date > effEnd) return false;
    return true;
  });
  const rangeExpenseItems = rangeItems.filter(isExpense);
  const rangeIncomeTotal = round2(
    rangeItems.filter(isIncome).reduce((s, e) => s + Number(e.amount || 0), 0)
  );

  const displayStart = effStart || earliestDate || today;
  const displayEnd = effEnd || latestDate || today;
  const startMs = new Date(`${displayStart}T12:00:00`).getTime();
  const endMs = new Date(`${displayEnd}T12:00:00`).getTime();
  const daySpan = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);

  const rangeTotal = round2(
    rangeExpenseItems.reduce((s, e) => s + Number(e.amount || 0), 0)
  );

  let prevPeriodTotal = 0;
  if (rangePreset !== 'ALL' && effStart && effEnd) {
    const prevEnd = shiftDateISO(effStart, -1);
    const prevStart = shiftDateISO(prevEnd, -(daySpan - 1));
    prevPeriodTotal = round2(
      allExpenses
        .filter(
          (e) => isExpense(e) && e.expense_date >= prevStart && e.expense_date <= prevEnd
        )
        .reduce((s, e) => s + Number(e.amount || 0), 0)
    );
  }
  const rangeChangePct =
    prevPeriodTotal > 0
      ? round2(((rangeTotal - prevPeriodTotal) / prevPeriodTotal) * 100)
      : 0;

  let rangeHighestItem: ExpenseWithUser | null = null;
  for (const it of rangeExpenseItems) {
    if (!rangeHighestItem || Number(it.amount) > Number(rangeHighestItem.amount)) {
      rangeHighestItem = it;
    }
  }

  const bucketMode: 'day' | 'month' = daySpan <= 95 ? 'day' : 'month';
  const rangeTimeline: RangeAnalytics['timeline'] = [];

  if (bucketMode === 'day') {
    for (let i = 0; i < daySpan; i++) {
      const dIso = shiftDateISO(displayStart, i);
      const stats = byDateMap.get(dIso) || { expense: 0, income: 0, count: 0 };
      const [, mm, dd] = dIso.split('-');
      rangeTimeline.push({
        key: dIso,
        label: `${Number(dd)} ${MONTH_NAMES[Number(mm) - 1]}`,
        date: dIso,
        total: round2(stats.expense),
        income: round2(stats.income),
        count: stats.count,
      });
    }
  } else {
    const [sy, sm] = displayStart.split('-').map(Number);
    const [ey, em] = displayEnd.split('-').map(Number);
    let cy = sy;
    let cm = sm;
    const monthTotals = new Map<string, { expense: number; income: number; count: number }>();
    for (const item of rangeItems) {
      const mk = item.expense_date.slice(0, 7);
      const cur = monthTotals.get(mk) || { expense: 0, income: 0, count: 0 };
      if (isIncome(item)) cur.income += Number(item.amount || 0);
      else cur.expense += Number(item.amount || 0);
      cur.count += 1;
      monthTotals.set(mk, cur);
    }
    let guard = 0;
    while ((cy < ey || (cy === ey && cm <= em)) && guard < 120) {
      const mk = `${cy}-${String(cm).padStart(2, '0')}`;
      const stats = monthTotals.get(mk) || { expense: 0, income: 0, count: 0 };
      rangeTimeline.push({
        key: mk,
        label: `${MONTH_NAMES[cm - 1]} ${String(cy).slice(2)}`,
        date: `${mk}-01`,
        total: round2(stats.expense),
        income: round2(stats.income),
        count: stats.count,
      });
      cm += 1;
      if (cm > 12) {
        cm = 1;
        cy += 1;
      }
      guard++;
    }
  }

  const rangeAnalytics: RangeAnalytics = {
    preset: rangePreset,
    label: rangeLabel,
    start: displayStart,
    end: displayEnd,
    daySpan,
    total: rangeTotal,
    incomeTotal: rangeIncomeTotal,
    netBalance: round2(rangeIncomeTotal - rangeTotal),
    previousPeriodTotal: prevPeriodTotal,
    changePct: rangeChangePct,
    dailyAverage: round2(rangeTotal / daySpan),
    averageTransaction:
      rangeExpenseItems.length > 0 ? round2(rangeTotal / rangeExpenseItems.length) : 0,
    count: rangeItems.length,
    highestItem: rangeHighestItem,
    byCategory: buildCategoryTotals(rangeItems),
    byMember: buildMemberTotals(rangeItems, members),
    byPaymentMethod: buildPaymentMethodTotals(rangeItems),
    bucketMode,
    timeline: rangeTimeline,
    items: rangeItems,
  };

  // 6. Rolling 30-Day Trend
  const trendEnd = targetDate <= today ? targetDate : today;
  const recent30DaysTrend: {
    date: string;
    shortDate: string;
    total: number;
    count: number;
  }[] = [];
  for (let i = 29; i >= 0; i--) {
    const dIso = shiftDateISO(trendEnd, -i);
    const stats = byDateMap.get(dIso) || { expense: 0, income: 0, count: 0 };
    const [, mm, dd] = dIso.split('-');
    recent30DaysTrend.push({
      date: dIso,
      shortDate: `${Number(dd)} ${MONTH_NAMES[Number(mm) - 1]}`,
      total: round2(stats.expense),
      count: stats.count,
    });
  }

  // 7. Recurring expense templates
  const recurringTemplates = allExpenses.filter(
    (e) => isExpense(e) && e.is_recurring === 1 && !e.recurring_parent_id
  );
  const recurringMonthlyTotal = round2(
    recurringTemplates.reduce((s, e) => s + Number(e.amount), 0)
  );

  // 8. Executive Insights
  const insights: ExecutiveInsight[] = [];

  if (status === 'over_budget') {
    insights.push({
      id: 'budget-red',
      tone: 'danger',
      title: `Critical Budget Alert (${percentUsed.toFixed(0)}%)`,
      description: `Monthly spending has reached ${percentUsed.toFixed(
        1
      )}% of your ${formatCurrency(budget, currency)} budget (red threshold ≥ 90%).`,
    });
  } else if (status === 'warning') {
    insights.push({
      id: 'budget-yellow',
      tone: 'warning',
      title: `Budget Caution (${percentUsed.toFixed(0)}%)`,
      description: `You have crossed 75% of your monthly budget. Keep daily spending under ${formatCurrency(
        safeDailySpend,
        currency
      )}/day.`,
    });
  } else {
    insights.push({
      id: 'budget-ok',
      tone: 'positive',
      title: `Healthy Budget Pace (${percentUsed.toFixed(0)}%)`,
      description: `${formatCurrency(remaining, currency)} of your ${formatCurrency(
        budget,
        currency
      )} budget remains (${savingsRatePct.toFixed(0)}% net savings rate).`,
    });
  }

  if (exceededCategoriesCount > 0) {
    const overList = categoryBudgets
      .filter((b) => b.status === 'exceeded')
      .map((b) => b.category)
      .slice(0, 2)
      .join(', ');
    insights.push({
      id: 'cat-over',
      tone: 'danger',
      title: `${exceededCategoriesCount} Category Limit${
        exceededCategoriesCount > 1 ? 's' : ''
      } Exceeded`,
      description: `${overList} exceeded the monthly category cap. Review Category Budget Limits to adjust spending.`,
    });
  } else if (monthlyByCategory[0]) {
    const topCat = monthlyByCategory[0];
    insights.push({
      id: 'top-cat',
      tone: 'info',
      title: `Top Category: ${topCat.category}`,
      description: `${topCat.category} makes up ${topCat.percentage.toFixed(
        1
      )}% (${formatCurrency(topCat.total, currency)}) of ${targetMonth} expenses.`,
    });
  }

  if (monthlyIncomeTotal > 0) {
    insights.push({
      id: 'cashflow',
      tone: monthlyRemainingBalance >= 0 ? 'positive' : 'danger',
      title:
        monthlyRemainingBalance >= 0
          ? `Positive Net Cashflow (+${formatCurrency(monthlyRemainingBalance, currency)})`
          : `Monthly Deficit (${formatCurrency(monthlyRemainingBalance, currency)})`,
      description: `Income of ${formatCurrency(
        monthlyIncomeTotal,
        currency
      )} vs Expenses of ${formatCurrency(monthlyTotal, currency)} in ${targetMonth}.`,
    });
  }

  insights.push({
    id: 'savings-progress',
    tone: 'info',
    title: `Family Savings: ${overallGoalPct.toFixed(0)}% of Target`,
    description: `${formatCurrency(goalsTotalSaved, currency)} saved toward ${formatCurrency(
      goalsTotalTarget,
      currency
    )} across ${goals.length} family goals.`,
  });

  return {
    range: rangeAnalytics,
    last6MonthsIncomeVsExpense,
    categoryBudgets,
    exceededCategoriesCount,
    savingsSummary: {
      goalsTotalSaved,
      goalsTotalTarget,
      overallPercent: overallGoalPct,
      monthlyNetSavings,
      combinedSavings: round2(goalsTotalSaved + monthlyNetSavings),
    },
    daily: {
      date: targetDate,
      total: dailyTotal,
      incomeTotal: dailyIncomeTotal,
      previousDayTotal,
      changePct: dailyChangePct,
      averageItem: dailyAverageItem,
      highestItem: dailyHighestItem,
      shareOfMonthBudgetPct,
      count: dailyItems.length,
      items: dailyItems,
      byCategory: buildCategoryTotals(dailyItems),
      byMember: buildMemberTotals(dailyItems, members),
      byPaymentMethod: buildPaymentMethodTotals(dailyItems),
      dayStrip,
    },
    weekly: {
      start: weekBounds.start,
      end: weekBounds.end,
      total: weeklyTotal,
      incomeTotal: weeklyIncomeTotal,
      previousWeekTotal,
      changePct: weeklyChangePct,
      dailyAverage: round2(weeklyTotal / 7),
      highestDay: highestWeekDay,
      count: weeklyItems.length,
      days: weeklyDays,
      items: weeklyItems,
      byCategory: buildCategoryTotals(weeklyItems),
      byMember: buildMemberTotals(weeklyItems, members),
      byPaymentMethod: buildPaymentMethodTotals(weeklyItems),
    },
    monthly: {
      month: targetMonth,
      total: monthlyTotal,
      incomeTotal: monthlyIncomeTotal,
      remainingBalance: monthlyRemainingBalance,
      savingsRatePct,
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
      byPaymentMethod: monthlyByPaymentMethod,
      dailyTimeline,
      items: monthlyItems,
    },
    yearly: {
      year: targetYear,
      total: yearlyTotal,
      incomeTotal: yearlyIncomeTotal,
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
      byPaymentMethod: buildPaymentMethodTotals(yearlyItems),
    },
    allTime: {
      total: allTimeTotal,
      incomeTotal: allTimeIncomeTotal,
      count: allExpenses.length,
      earliestDate,
      latestDate,
      averageTransaction:
        allTimeExpenses.length > 0 ? round2(allTimeTotal / allTimeExpenses.length) : 0,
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
