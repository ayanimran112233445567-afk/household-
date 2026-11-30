import {
  CATEGORY_META,
  DATE_RANGE_PRESETS,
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
  CategoryTotal,
  DayStripItem,
  ExecutiveInsight,
  ExpenseWithUser,
  FamilyRecord,
  MemberTotal,
  PaymentMethodTotal,
  RangeAnalytics,
  UserRecord,
} from './types';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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

function buildPaymentMethodTotals(items: ExpenseWithUser[]): PaymentMethodTotal[] {
  const grandTotal = items.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const map = new Map<string, { total: number; count: number }>();
  for (const item of items) {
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

  // Pre-index totals by date for fast calendar/strip building
  const byDateMap = new Map<string, { total: number; count: number }>();
  for (const e of allExpenses) {
    const cur = byDateMap.get(e.expense_date) || { total: 0, count: 0 };
    cur.total += Number(e.amount || 0);
    cur.count += 1;
    byDateMap.set(e.expense_date, cur);
  }

  // 1. Daily View (Full Detailed Analytics + 14-day interactive strip)
  const dailyItems = allExpenses.filter((e) => e.expense_date === targetDate);
  const dailyTotal = round2(dailyItems.reduce((s, e) => s + Number(e.amount), 0));
  const prevDayDate = shiftDateISO(targetDate, -1);
  const previousDayTotal = round2(byDateMap.get(prevDayDate)?.total || 0);
  const dailyChangePct =
    previousDayTotal > 0
      ? round2(((dailyTotal - previousDayTotal) / previousDayTotal) * 100)
      : dailyTotal > 0
      ? 100
      : 0;
  const dailyAverageItem =
    dailyItems.length > 0 ? round2(dailyTotal / dailyItems.length) : 0;
  let dailyHighestItem: ExpenseWithUser | null = null;
  for (const item of dailyItems) {
    if (!dailyHighestItem || Number(item.amount) > Number(dailyHighestItem.amount)) {
      dailyHighestItem = item;
    }
  }
  const shareOfMonthBudgetPct =
    budget > 0 ? round2((dailyTotal / budget) * 100) : 0;

  // Build 14-day interactive ribbon around selectedDate (ending at today if close to today)
  const dayStrip: DayStripItem[] = [];
  const endOffset = targetDate >= today ? 0 : Math.min(3, Math.floor((new Date(`${today}T12:00:00`).getTime() - new Date(`${targetDate}T12:00:00`).getTime()) / 86400000));
  const anchorEnd = shiftDateISO(targetDate, endOffset);
  for (let i = 13; i >= 0; i--) {
    const dIso = shiftDateISO(anchorEnd, -i);
    const dObj = new Date(`${dIso}T12:00:00`);
    const stats = byDateMap.get(dIso) || { total: 0, count: 0 };
    dayStrip.push({
      date: dIso,
      dayNum: dObj.getDate(),
      weekdayShort: WEEKDAY_SHORT[dObj.getDay()],
      monthShort: MONTH_NAMES[dObj.getMonth()],
      total: round2(stats.total),
      count: stats.count,
      isSelected: dIso === targetDate,
      isToday: dIso === today,
    });
  }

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
  const weeklyChangePct =
    previousWeekTotal > 0
      ? round2(((weeklyTotal - previousWeekTotal) / previousWeekTotal) * 100)
      : 0;

  const weeklyDays = weekBounds.days.map((d) => {
    const dayItems = weeklyItems.filter((e) => e.expense_date === d.date);
    return {
      ...d,
      total: round2(dayItems.reduce((s, e) => s + Number(e.amount), 0)),
      count: dayItems.length,
    };
  });

  let highestWeekDay: { date: string; label: string; total: number } | null = null;
  for (const d of weeklyDays) {
    if (d.total > 0 && (!highestWeekDay || d.total > highestWeekDay.total)) {
      highestWeekDay = { date: d.date, label: d.label, total: d.total };
    }
  }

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

  // Complete day-by-day calendar timeline for the selected month
  let cumulative = 0;
  const dailyTimeline: {
    day: number;
    date: string;
    label: string;
    weekdayShort: string;
    total: number;
    count: number;
    cumulative: number;
  }[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dateIso = `${targetMonth}-${String(day).padStart(2, '0')}`;
    const dObj = new Date(`${dateIso}T12:00:00`);
    const stats = byDateMap.get(dateIso) || { total: 0, count: 0 };
    const daySum = round2(stats.total);
    cumulative = round2(cumulative + daySum);
    dailyTimeline.push({
      day,
      date: dateIso,
      label: `${day} ${MONTH_NAMES[mNum - 1] || ''}`,
      weekdayShort: WEEKDAY_SHORT[dObj.getDay()],
      total: daySum,
      count: stats.count,
      cumulative,
    });
  }

  const monthlyByCategory = buildCategoryTotals(monthlyItems);
  const monthlyByMember = buildMemberTotals(monthlyItems, members);
  const monthlyByPaymentMethod = buildPaymentMethodTotals(monthlyItems);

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

  // 5B. Custom / Financial Preset Range Analytics (0D, 7D, MTD, 30D, QTD, 90D, 6M, YTD, 1Y, ALL, CUSTOM)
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

  const displayStart = effStart || earliestDate || today;
  const displayEnd = effEnd || latestDate || today;
  const startMs = new Date(`${displayStart}T12:00:00`).getTime();
  const endMs = new Date(`${displayEnd}T12:00:00`).getTime();
  const daySpan = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);

  const rangeTotal = round2(
    rangeItems.reduce((s, e) => s + Number(e.amount || 0), 0)
  );

  // Previous equivalent window comparison (skip for ALL)
  let prevPeriodTotal = 0;
  if (rangePreset !== 'ALL' && effStart && effEnd) {
    const prevEnd = shiftDateISO(effStart, -1);
    const prevStart = shiftDateISO(prevEnd, -(daySpan - 1));
    prevPeriodTotal = round2(
      allExpenses
        .filter((e) => e.expense_date >= prevStart && e.expense_date <= prevEnd)
        .reduce((s, e) => s + Number(e.amount || 0), 0)
    );
  }
  const rangeChangePct =
    prevPeriodTotal > 0
      ? round2(((rangeTotal - prevPeriodTotal) / prevPeriodTotal) * 100)
      : 0;

  let rangeHighestItem: ExpenseWithUser | null = null;
  for (const it of rangeItems) {
    if (!rangeHighestItem || Number(it.amount) > Number(rangeHighestItem.amount)) {
      rangeHighestItem = it;
    }
  }

  // Auto-bucket timeline: by day if <= 95 days, by month if > 95 days (6M, YTD, 1Y, ALL)
  const bucketMode: 'day' | 'month' = daySpan <= 95 ? 'day' : 'month';
  const rangeTimeline: RangeAnalytics['timeline'] = [];

  if (bucketMode === 'day') {
    for (let i = 0; i < daySpan; i++) {
      const dIso = shiftDateISO(displayStart, i);
      const stats = byDateMap.get(dIso) || { total: 0, count: 0 };
      const [, mm, dd] = dIso.split('-');
      rangeTimeline.push({
        key: dIso,
        label: `${Number(dd)} ${MONTH_NAMES[Number(mm) - 1]}`,
        date: dIso,
        total: round2(stats.total),
        count: stats.count,
      });
    }
  } else {
    // Group chronologically by YYYY-MM from displayStart's month to displayEnd's month
    const [sy, sm] = displayStart.split('-').map(Number);
    const [ey, em] = displayEnd.split('-').map(Number);
    let cy = sy;
    let cm = sm;
    const monthTotals = new Map<string, { total: number; count: number }>();
    for (const item of rangeItems) {
      const mk = item.expense_date.slice(0, 7);
      const cur = monthTotals.get(mk) || { total: 0, count: 0 };
      cur.total += Number(item.amount || 0);
      cur.count += 1;
      monthTotals.set(mk, cur);
    }
    let guard = 0;
    while ((cy < ey || (cy === ey && cm <= em)) && guard < 120) {
      const mk = `${cy}-${String(cm).padStart(2, '0')}`;
      const stats = monthTotals.get(mk) || { total: 0, count: 0 };
      rangeTimeline.push({
        key: mk,
        label: `${MONTH_NAMES[cm - 1]} ${String(cy).slice(2)}`,
        date: `${mk}-01`,
        total: round2(stats.total),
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
    previousPeriodTotal: prevPeriodTotal,
    changePct: rangeChangePct,
    dailyAverage: round2(rangeTotal / daySpan),
    averageTransaction:
      rangeItems.length > 0 ? round2(rangeTotal / rangeItems.length) : 0,
    count: rangeItems.length,
    highestItem: rangeHighestItem,
    byCategory: buildCategoryTotals(rangeItems),
    byMember: buildMemberTotals(rangeItems, members),
    byPaymentMethod: buildPaymentMethodTotals(rangeItems),
    bucketMode,
    timeline: rangeTimeline,
    items: rangeItems,
  };

  // 6. Rolling 30-Day Trend ending at selectedDate (or today)
  const trendEnd = targetDate <= today ? targetDate : today;
  const recent30DaysTrend: {
    date: string;
    shortDate: string;
    total: number;
    count: number;
  }[] = [];
  for (let i = 29; i >= 0; i--) {
    const dIso = shiftDateISO(trendEnd, -i);
    const stats = byDateMap.get(dIso) || { total: 0, count: 0 };
    const [, mm, dd] = dIso.split('-');
    recent30DaysTrend.push({
      date: dIso,
      shortDate: `${Number(dd)} ${MONTH_NAMES[Number(mm) - 1]}`,
      total: round2(stats.total),
      count: stats.count,
    });
  }

  // 7. Recurring templates summary
  const recurringTemplates = allExpenses.filter(
    (e) => e.is_recurring === 1 && !e.recurring_parent_id
  );
  const recurringMonthlyTotal = round2(
    recurringTemplates.reduce((s, e) => s + Number(e.amount), 0)
  );

  // 8. Plain-Language Executive Insights
  const insights: ExecutiveInsight[] = [];

  if (status === 'over_budget') {
    insights.push({
      id: 'budget-over',
      tone: 'danger',
      title: `Budget Alert (${targetMonth})`,
      description: `Spending is ${formatCurrency(
        Math.abs(remaining),
        currency
      )} over your ${formatCurrency(
        budget,
        currency
      )} limit. Review Dining & Shopping to bring ${targetMonth} back under control.`,
    });
  } else if (status === 'warning') {
    insights.push({
      id: 'budget-warn',
      tone: 'warning',
      title: `Approaching Limit (${targetMonth})`,
      description: `${percentUsed.toFixed(0)}% of your budget is used. Stay under ${formatCurrency(
        safeDailySpend,
        currency
      )}/day for the remaining ${daysRemaining} days.`,
    });
  } else {
    insights.push({
      id: 'budget-ok',
      tone: 'positive',
      title: `On Track (${targetMonth})`,
      description: `${formatCurrency(
        remaining,
        currency
      )} remains (${(100 - percentUsed).toFixed(0)}% free). Safe daily allowance: ${formatCurrency(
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
      description: `${topCat.category} leads ${targetMonth} at ${topCat.percentage.toFixed(
        1
      )}% (${formatCurrency(topCat.total, currency)}) across ${topCat.count} entries.`,
    });
  }

  if (previousMonthTotal > 0) {
    const dir = monthOverMonthChangePct <= 0 ? 'lower' : 'higher';
    insights.push({
      id: 'mom-compare',
      tone: monthOverMonthChangePct <= 0 ? 'positive' : 'warning',
      title: `${Math.abs(monthOverMonthChangePct).toFixed(1)}% ${dir} vs ${prevMonthKey}`,
      description: `${prevMonthKey} totaled ${formatCurrency(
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
      title: `Fixed Bills: ${fixedPct.toFixed(0)}% of Budget`,
      description: `${recurringTemplates.length} recurring monthly bills total ${formatCurrency(
        recurringMonthlyTotal,
        currency
      )}/mo, leaving ${formatCurrency(
        Math.max(0, budget - recurringMonthlyTotal),
        currency
      )} for flexible spending.`,
    });
  }

  return {
    range: rangeAnalytics,
    daily: {
      date: targetDate,
      total: dailyTotal,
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
