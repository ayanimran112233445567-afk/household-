'use client';

import React, { useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Wallet,
  Repeat,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Pencil,
  Trash2,
  Sparkles,
  Crown,
  Info,
  Clock,
  ShieldCheck,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Receipt,
  CalendarRange,
  Download,
  Filter,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  Scale,
} from 'lucide-react';
import {
  CATEGORY_META,
  DATE_RANGE_PRESETS,
  formatCurrency,
  formatDisplayDate,
  getTodayISO,
  type DateRangePresetKey,
  type TransactionType,
} from '@/lib/constants';
import type {
  AnalyticsSummary,
  BillReminderRecord,
  ExpenseWithUser,
  FamilyRecord,
  PaymentMethodTotal,
  SavingsGoalRecord,
  UserRecord,
} from '@/lib/types';
import {
  CategoryPieChart,
  IncomeVsExpenseBarChart,
  MemberBreakdownList,
  MonthlyCumulativeChart,
  RangeTimelineChart,
  SpendingTrendAreaChart,
  WeeklyBarChart,
  YearlyBarChart,
} from './ChartsPanel';
import BudgetBillsGoalsPanel from './BudgetBillsGoalsPanel';

interface DashboardTabProps {
  summary: AnalyticsSummary;
  family: FamilyRecord;
  currentUser: UserRecord;
  bills: BillReminderRecord[];
  savingsGoals: SavingsGoalRecord[];
  selectedDate: string;
  selectedWeekDate: string;
  selectedMonth: string;
  selectedYear: number;
  rangePreset: DateRangePresetKey;
  rangeStart: string;
  rangeEnd: string;
  onSelectRangePreset: (preset: Exclude<DateRangePresetKey, 'CUSTOM'>) => void;
  onSelectCustomRange: (start: string, end: string) => void;
  onChangeDate: (d: string) => void;
  onChangeWeekDate: (d: string) => void;
  onChangeMonth: (m: string) => void;
  onChangeYear: (y: number) => void;
  onQuickAdd: (dateOverride?: string, typeOverride?: TransactionType) => void;
  onEditExpense: (expense: ExpenseWithUser) => void;
  onDeleteExpense: (expense: ExpenseWithUser) => void;
  onFilterByMember: (userId: string) => void;
  onRefreshWithToast: (msg: string) => void;
}

type PeriodTab = 'range' | 'daily' | 'weekly' | 'monthly' | 'yearly';

function shiftDate(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function shiftMonth(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function PaymentMixBlock({
  items,
  currency,
  title = 'Payment Channels',
}: {
  items: PaymentMethodTotal[];
  currency: string;
  title?: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-3">
        <CreditCard className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
        {title}
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-slate-400">No payments logged in this period.</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((pm) => (
            <div key={pm.method} className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                  {pm.method} ({pm.count})
                </span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                  {formatCurrency(pm.total, currency)} ({pm.percentage.toFixed(0)}%)
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-500 to-gold-400"
                  style={{ width: `${pm.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DashboardTab({
  summary,
  family,
  currentUser,
  bills,
  savingsGoals,
  selectedDate,
  selectedWeekDate,
  selectedMonth,
  selectedYear,
  rangePreset,
  rangeStart,
  rangeEnd,
  onSelectRangePreset,
  onSelectCustomRange,
  onChangeDate,
  onChangeWeekDate,
  onChangeMonth,
  onChangeYear,
  onQuickAdd,
  onEditExpense,
  onDeleteExpense,
  onFilterByMember,
  onRefreshWithToast,
}: DashboardTabProps) {
  const [period, setPeriod] = useState<PeriodTab>('range');
  const [showGuide, setShowGuide] = useState(false);
  const [showAllRangeItems, setShowAllRangeItems] = useState(false);

  const currency = family.currency;
  const today = getTodayISO();
  const { range, daily, weekly, monthly, yearly, allTime, recent30DaysTrend, insights } =
    summary;

  function handlePresetClick(preset: Exclude<DateRangePresetKey, 'CUSTOM'>) {
    onSelectRangePreset(preset);
    setShowAllRangeItems(false);
    setPeriod('range');
  }

  function handleCustomStartChange(nextStart: string) {
    onSelectCustomRange(nextStart, rangeEnd);
    setPeriod('range');
  }

  function handleCustomEndChange(nextEnd: string) {
    onSelectCustomRange(rangeStart, nextEnd);
    setPeriod('range');
  }

  const activePresetInfo = DATE_RANGE_PRESETS.find((p) => p.key === rangePreset);
  const rangeExportCsv = `/api/export?scope=custom&format=csv&startDate=${encodeURIComponent(
    range.start
  )}&endDate=${encodeURIComponent(range.end)}`;
  const rangeExportXls = `/api/export?scope=custom&format=xls&startDate=${encodeURIComponent(
    range.start
  )}&endDate=${encodeURIComponent(range.end)}`;

  function canEdit(exp: ExpenseWithUser) {
    return (
      exp.user_id === currentUser.user_id ||
      exp.created_by === currentUser.user_id ||
      currentUser.role === 'Admin'
    );
  }

  function jumpToDay(dateIso: string) {
    onChangeDate(dateIso);
    setPeriod('daily');
  }

  const budgetBarColor =
    monthly.percentUsed >= 90
      ? 'from-rose-600 to-rose-400'
      : monthly.percentUsed >= 75
      ? 'from-amber-400 to-yellow-400'
      : 'from-emerald-500 to-teal-400';

  const monthlyExportCsv = `/api/export?scope=monthly&month=${encodeURIComponent(
    monthly.month
  )}&format=csv`;
  const monthlyExportXls = `/api/export?scope=monthly&month=${encodeURIComponent(
    monthly.month
  )}&format=xls`;

  const weekDiff = weekly.total - weekly.previousWeekTotal;
  const dayDiff = daily.total - daily.previousDayTotal;

  // Dynamic Hero headline & metrics synchronized to active period!
  const heroHeading =
    period === 'range'
      ? {
          badge: `${rangePreset === 'CUSTOM' ? 'Custom Range' : rangePreset} • ${formatDisplayDate(
            range.start
          )} → ${formatDisplayDate(range.end)}`,
          primaryValue: formatCurrency(range.total, currency),
          secondaryText: `${range.label} (${range.daySpan} ${
            range.daySpan === 1 ? 'day' : 'days'
          }) • ${range.count} ${range.count === 1 ? 'transaction' : 'transactions'}`,
          subtitle: activePresetInfo
            ? `${activePresetInfo.fullName}: ${activePresetInfo.explanation}. Every chart, category share, member total, payment mix, and transaction row below reflects this exact timeframe.`
            : `Custom range from ${formatDisplayDate(range.start)} to ${formatDisplayDate(
                range.end
              )}. Every summary and chart below updates live to this exact window.`,
          ctaLabel: rangePreset === '0D' ? 'Add Today' : 'Log Expense',
          ctaDate: rangePreset === '0D' ? today : undefined,
        }
      : period === 'daily'
      ? {
          badge: `Daily Focus • ${formatDisplayDate(daily.date)}`,
          primaryValue: formatCurrency(daily.total, currency),
          secondaryText: `${daily.count} ${
            daily.count === 1 ? 'transaction' : 'transactions'
          } logged on this date (${daily.shareOfMonthBudgetPct.toFixed(1)}% of monthly budget)`,
          subtitle: `Every panel below — categories, family members, payment channels, and itemized receipts — is live-synced to ${formatDisplayDate(
            daily.date
          )} (Month ${monthly.month}).`,
          ctaLabel: `Add for ${daily.date.slice(5)}`,
          ctaDate: daily.date,
        }
      : period === 'weekly'
      ? {
          badge: `Weekly Focus • ${formatDisplayDate(weekly.start)} – ${formatDisplayDate(
            weekly.end
          )}`,
          primaryValue: formatCurrency(weekly.total, currency),
          secondaryText: `Monday to Sunday • ${weekly.count} entries • Avg ${formatCurrency(
            weekly.dailyAverage,
            currency
          )}/day`,
          subtitle:
            'Synchronized weekly analysis across all 7 days (Mon–Sun) with category split, family member totals, and day-by-day itemized receipts.',
          ctaLabel: 'Log Expense',
          ctaDate: undefined,
        }
      : period === 'monthly'
      ? {
          badge: `Monthly Focus • ${monthly.month}`,
          primaryValue: formatCurrency(monthly.total, currency),
          secondaryText: `spent of ${formatCurrency(monthly.budget, currency)} monthly budget`,
          subtitle:
            'Complete monthly budget command center combining daily calendar activity, 30-day trend, cumulative budget pace, categories, and members.',
          ctaLabel: 'Log Expense',
          ctaDate: undefined,
        }
      : {
          badge: `Annual Focus • Year ${yearly.year}`,
          primaryValue: formatCurrency(yearly.total, currency),
          secondaryText: `${yearly.count} total entries • Avg ${formatCurrency(
            yearly.monthlyAverage,
            currency
          )}/month`,
          subtitle: `Full 12-month financial comparison for ${yearly.year} against your household monthly budget limit with category, member, and variance tables.`,
          ctaLabel: 'Log Expense',
          ctaDate: undefined,
        };

  return (
    <div className="space-y-6">
      {/* 0A. TOP 4 SUMMARY CARDS: INCOME, EXPENSES, REMAINING BALANCE, TOTAL SAVINGS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="luxury-card p-5 border-emerald-200/70 dark:border-emerald-900/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Total Monthly Income
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {formatCurrency(monthly.incomeTotal, currency)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Month: {monthly.month}</span>
            <button
              type="button"
              onClick={() => onQuickAdd(undefined, 'income')}
              className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              + Add Income
            </button>
          </div>
        </div>

        <div className="luxury-card p-5 border-rose-200/60 dark:border-rose-900/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Total Expenses
            </span>
            <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(monthly.total, currency)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Budget: {formatCurrency(monthly.budget, currency)}</span>
            <button
              type="button"
              onClick={() => onQuickAdd(undefined, 'expense')}
              className="font-bold text-teal-700 dark:text-teal-400 hover:underline"
            >
              + Add Expense
            </button>
          </div>
        </div>

        <div className="luxury-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Remaining Balance
            </span>
            <span className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`mt-2.5 text-2xl font-extrabold tabular-nums ${
              monthly.remainingBalance >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(monthly.remainingBalance, currency)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Income − Expenses ({monthly.savingsRatePct.toFixed(0)}% net saved)
          </div>
        </div>

        <div className="luxury-card p-5 border-gold-300/60 dark:border-gold-600/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Total Savings
            </span>
            <span className="w-8 h-8 rounded-xl bg-gold-50 dark:bg-gold-700/20 text-gold-600 dark:text-gold-400 flex items-center justify-center">
              <PiggyBank className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-extrabold text-gold-600 dark:text-gold-400 tabular-nums">
            {formatCurrency(summary.savingsSummary.goalsTotalSaved, currency)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.savingsSummary.overallPercent.toFixed(0)}% of{' '}
            {formatCurrency(summary.savingsSummary.goalsTotalTarget, currency)} goals
          </div>
        </div>
      </div>

      {/* 0B. VISUAL MONTHLY BUDGET PROGRESS BAR (YELLOW >= 75%, RED >= 90%) + MONTHLY EXPORT */}
      <div className="luxury-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Monthly Budget Usage ({monthly.month})
              </h2>
              {monthly.percentUsed >= 90 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[11px] font-extrabold border border-rose-200 dark:border-rose-800">
                  <AlertTriangle className="w-3 h-3" />
                  Red Alert: {monthly.percentUsed.toFixed(1)}% Used (≥90%)
                </span>
              ) : monthly.percentUsed >= 75 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[11px] font-extrabold border border-amber-200 dark:border-amber-800">
                  <AlertTriangle className="w-3 h-3" />
                  Caution: {monthly.percentUsed.toFixed(1)}% Used (≥75%)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold">
                  <CheckCircle2 className="w-3 h-3" />
                  Healthy: {monthly.percentUsed.toFixed(1)}% Used
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Spent <strong>{formatCurrency(monthly.total, currency)}</strong> of{' '}
              <strong>{formatCurrency(monthly.budget, currency)}</strong> monthly cap •{' '}
              {monthly.remaining >= 0
                ? `${formatCurrency(monthly.remaining, currency)} remaining`
                : `Over budget by ${formatCurrency(Math.abs(monthly.remaining), currency)}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={monthlyExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </a>
            <a
              href={monthlyExportXls}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold transition"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </a>
          </div>
        </div>

        <div className="relative h-3.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${budgetBarColor} transition-all duration-700`}
            style={{ width: `${Math.min(100, monthly.percentUsed)}%` }}
          />
          {/* 75% and 90% threshold markers */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-500/70"
            style={{ left: '75%' }}
            title="75% Warning Threshold"
          />
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-rose-500/80"
            style={{ left: '90%' }}
            title="90% Red Alert Threshold"
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
          <span>0%</span>
          <span>75% Yellow Caution • 90% Red Alert</span>
          <span>100%</span>
        </div>
      </div>

      {/* 0C. 6-MONTH INCOME VS EXPENSES BAR CHART + CATEGORY DONUT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="luxury-card p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Monthly Income vs. Expenses (Last 6 Months)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Side-by-side comparison of household earnings (green) and spending (red)
            </p>
          </div>
          <IncomeVsExpenseBarChart
            data={summary.last6MonthsIncomeVsExpense}
            currency={currency}
          />
        </div>

        <div className="luxury-card p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Expense Distribution by Category ({monthly.month})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Donut breakdown across Groceries, Utilities, Rent, Medical, Education & more
            </p>
          </div>
          <CategoryPieChart
            data={monthly.byCategory}
            currency={currency}
            totalLabel={monthly.month}
            totalAmount={monthly.total}
          />
        </div>
      </div>

      {/* 0D. CATEGORY BUDGET LIMITS, UPCOMING BILLS (MARK AS PAID), AND FAMILY SAVINGS GOALS */}
      <BudgetBillsGoalsPanel
        currency={currency}
        activeMonth={monthly.month}
        categoryBudgets={summary.categoryBudgets}
        bills={bills}
        savingsGoals={savingsGoals}
        onRefresh={onRefreshWithToast}
      />

      {/* 0. GLOBAL FINANCIAL DATE FILTER BAR (0D, 7D, MTD, 30D, QTD, 90D, 6M, YTD, 1Y, ALL, CUSTOM) */}
      <div className="luxury-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <Filter className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                Financial Date Filter
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Active: <strong className="text-teal-700 dark:text-teal-400">{range.label}</strong> (
                {formatDisplayDate(range.start)} → {formatDisplayDate(range.end)} • {range.daySpan}{' '}
                {range.daySpan === 1 ? 'day' : 'days'})
              </p>
            </div>
          </div>

          {/* Custom From -> To Date Inputs */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-400">From</span>
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => handleCustomStartChange(e.target.value)}
                className="text-xs font-bold text-slate-800 dark:text-slate-100 bg-transparent outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-400">To</span>
              <input
                type="date"
                value={rangeEnd}
                onChange={(e) => handleCustomEndChange(e.target.value)}
                className="text-xs font-bold text-slate-800 dark:text-slate-100 bg-transparent outline-none"
              />
            </div>
          </div>
        </div>

        {/* One-Click Financial Preset Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {DATE_RANGE_PRESETS.map((p) => {
            const active = period === 'range' && rangePreset === p.key;
            return (
              <button
                key={p.key}
                type="button"
                title={`${p.fullName} — ${p.explanation}`}
                onClick={() => handlePresetClick(p.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-teal-700 to-teal-600 text-white shadow-md shadow-teal-700/25 ring-1 ring-gold-400/70'
                    : 'bg-slate-100 dark:bg-slate-800/90 hover:bg-teal-50 dark:hover:bg-teal-950/70 text-slate-700 dark:text-slate-300 hover:text-teal-800 dark:hover:text-teal-300 border border-transparent hover:border-teal-300/60 dark:hover:border-teal-700/60'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. DYNAMIC SYNCHRONIZED LUXURY HERO COMMAND CARD */}
      <div className="luxury-hero text-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-900/20 border border-teal-800/40 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-gold-400/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-teal-400/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-gold-300 bg-gold-400/15 border border-gold-400/30 px-3 py-1 rounded-full">
                  <Crown className="w-3.5 h-3.5" />
                  {family.family_name}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-200 bg-white/10 px-3 py-1 rounded-full">
                  <CalendarRange className="w-3.5 h-3.5" />
                  {heroHeading.badge}
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-3 flex-wrap">
                <span className="text-3xl sm:text-5xl font-extrabold tracking-tight tabular-nums">
                  {heroHeading.primaryValue}
                </span>
                <span className="text-sm text-teal-100/80 font-medium tabular-nums">
                  {heroHeading.secondaryText}
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-300 max-w-2xl leading-relaxed">
                {heroHeading.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {monthly.status === 'over_budget' ? (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-rose-500/20 text-rose-200 border border-rose-400/30 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4" />
                  {monthly.month}: Over by {formatCurrency(Math.abs(monthly.remaining), currency)}
                </div>
              ) : monthly.status === 'warning' ? (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-500/20 text-amber-200 border border-amber-400/30 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4" />
                  {monthly.month}: {formatCurrency(monthly.remaining, currency)} left
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  {monthly.month}: {formatCurrency(monthly.remaining, currency)} remaining
                </div>
              )}

              <button
                type="button"
                onClick={() => onQuickAdd(heroHeading.ctaDate)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-slate-950 font-extrabold text-xs shadow-lg shadow-gold-500/25 transition"
              >
                <Plus className="w-4 h-4" />
                {heroHeading.ctaLabel}
              </button>
            </div>
          </div>

          {/* Synced Monthly Budget Progress Bar (Always visible for context) */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-teal-100/80 mb-1.5">
              <span>
                Synced Month Budget ({monthly.month}):{' '}
                <strong className="text-white tabular-nums">
                  {formatCurrency(monthly.total, currency)} /{' '}
                  {formatCurrency(monthly.budget, currency)}
                </strong>
              </span>
              <span className="font-bold text-gold-300 tabular-nums">
                {monthly.percentUsed.toFixed(1)}% used
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-white/10 overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${budgetBarColor} transition-all duration-500`}
                style={{ width: `${Math.min(100, monthly.percentUsed)}%` }}
              />
            </div>
          </div>

          {/* Dynamic 4-Metric Bar synchronized to the active view! */}
          {period === 'range' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  vs Previous {range.daySpan}d Period
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 flex items-center gap-1">
                  {rangePreset === 'ALL' ? (
                    <span className="text-slate-200">Full History</span>
                  ) : (
                    <>
                      {range.changePct <= 0 ? (
                        <TrendingDown className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <TrendingUp className="w-4 h-4 text-amber-400" />
                      )}
                      <span
                        className={
                          range.changePct <= 0 ? 'text-emerald-300' : 'text-amber-300'
                        }
                      >
                        {range.changePct > 0 ? '+' : ''}
                        {range.changePct.toFixed(1)}%
                      </span>
                    </>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {rangePreset === 'ALL'
                    ? `${range.daySpan} days tracked`
                    : `Prev window: ${formatCurrency(range.previousPeriodTotal, currency)}`}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Daily Average ({rangePreset})
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-gold-300">
                  {formatCurrency(range.dailyAverage, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Avg per entry: {formatCurrency(range.averageTransaction, currency)}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Largest Expense ({rangePreset})
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-white truncate">
                  {range.highestItem
                    ? formatCurrency(range.highestItem.amount, currency)
                    : formatCurrency(0, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                  {range.highestItem
                    ? `${range.highestItem.item_name} (${range.highestItem.expense_date})`
                    : 'No items in range'}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Top Category ({rangePreset})
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-white truncate">
                  {range.byCategory[0]?.category || '—'}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {range.byCategory[0]
                    ? `${formatCurrency(range.byCategory[0].total, currency)} (${range.byCategory[0].percentage.toFixed(0)}%)`
                    : 'No spending yet'}
                </div>
              </div>
            </div>
          )}

          {period === 'daily' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  vs Previous Day
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 flex items-center gap-1">
                  {dayDiff <= 0 ? (
                    <TrendingDown className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <TrendingUp className="w-4 h-4 text-amber-400" />
                  )}
                  <span className={dayDiff <= 0 ? 'text-emerald-300' : 'text-amber-300'}>
                    {dayDiff >= 0 ? '+' : '-'}
                    {formatCurrency(Math.abs(dayDiff), currency)}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Prev day total: {formatCurrency(daily.previousDayTotal, currency)}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Largest Purchase Today
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-gold-300 truncate">
                  {daily.highestItem
                    ? formatCurrency(daily.highestItem.amount, currency)
                    : formatCurrency(0, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                  {daily.highestItem ? daily.highestItem.item_name : 'No items on this day'}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Average Per Entry
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-white">
                  {formatCurrency(daily.averageItem, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Across {daily.count} {daily.count === 1 ? 'purchase' : 'purchases'}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Safe Daily Budget Pace
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-white">
                  {formatCurrency(monthly.safeDailySpend || monthly.dailyAverage, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Monthly avg: {formatCurrency(monthly.dailyAverage, currency)}/day
                </div>
              </div>
            </div>
          )}

          {period === 'weekly' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  vs Previous Week
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 flex items-center gap-1">
                  {weekDiff <= 0 ? (
                    <TrendingDown className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <TrendingUp className="w-4 h-4 text-amber-400" />
                  )}
                  <span className={weekDiff <= 0 ? 'text-emerald-300' : 'text-amber-300'}>
                    {weekly.changePct > 0 ? '+' : ''}
                    {weekly.changePct.toFixed(1)}%
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Prev week: {formatCurrency(weekly.previousWeekTotal, currency)}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Daily Average (Mon–Sun)
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-gold-300">
                  {formatCurrency(weekly.dailyAverage, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Total divided across 7 days
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Highest Spending Day
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-white truncate">
                  {weekly.highestDay
                    ? `${weekly.highestDay.label.slice(0, 3)} (${formatCurrency(
                        weekly.highestDay.total,
                        currency
                      )})`
                    : '—'}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {weekly.highestDay ? formatDisplayDate(weekly.highestDay.date) : 'No entries'}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Top Weekly Category
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-white truncate">
                  {weekly.byCategory[0]?.category || '—'}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {weekly.byCategory[0]
                    ? `${formatCurrency(weekly.byCategory[0].total, currency)} (${weekly.byCategory[0].percentage.toFixed(0)}%)`
                    : '0 entries'}
                </div>
              </div>
            </div>
          )}

          {period === 'monthly' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Safe Daily Allowance
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-gold-300">
                  {formatCurrency(monthly.safeDailySpend, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {monthly.daysRemaining > 0
                    ? `For remaining ${monthly.daysRemaining} days`
                    : 'Month completed'}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Daily Average ({monthly.month})
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-white">
                  {formatCurrency(monthly.dailyAverage, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Projected end: {formatCurrency(monthly.projectedMonthTotal, currency)}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  vs Previous Month
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 flex items-center gap-1">
                  {monthly.monthOverMonthChangePct <= 0 ? (
                    <TrendingDown className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <TrendingUp className="w-4 h-4 text-amber-400" />
                  )}
                  <span
                    className={
                      monthly.monthOverMonthChangePct <= 0
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                    }
                  >
                    {monthly.monthOverMonthChangePct > 0 ? '+' : ''}
                    {monthly.monthOverMonthChangePct.toFixed(1)}%
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Prev month: {formatCurrency(monthly.previousMonthTotal, currency)}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Recurring Fixed Bills
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-white">
                  {formatCurrency(summary.recurringMonthlyTotal, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {summary.recurringCount} auto-logged bills / month
                </div>
              </div>
            </div>
          )}

          {period === 'yearly' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Monthly Average ({yearly.year})
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-gold-300">
                  {formatCurrency(yearly.monthlyAverage, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Target: {formatCurrency(yearly.monthlyBudget, currency)}/mo
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Annual Budget Variance
                </div>
                <div
                  className={`text-lg font-extrabold tabular-nums mt-1 ${
                    yearly.annualSavings >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {yearly.annualSavings >= 0 ? '+' : ''}
                  {formatCurrency(yearly.annualSavings, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {yearly.annualSavings >= 0 ? 'Under annual budget' : 'Over annual budget'}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Previous Year ({yearly.year - 1})
                </div>
                <div className="text-lg font-extrabold tabular-nums mt-1 text-white">
                  {formatCurrency(yearly.previousYearTotal, currency)}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Full calendar comparison
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
                <div className="text-[11px] font-semibold text-teal-200/80">
                  Peak / Lowest Month
                </div>
                <div className="text-sm font-extrabold tabular-nums mt-1 text-white">
                  {yearly.highestMonth
                    ? `${yearly.highestMonth.month}: ${formatCurrency(
                        yearly.highestMonth.total,
                        currency
                      )}`
                    : '—'}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Low:{' '}
                  {yearly.lowestMonth
                    ? `${yearly.lowestMonth.month} (${formatCurrency(
                        yearly.lowestMonth.total,
                        currency
                      )})`
                    : '—'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. FOUR SYNCHRONIZED PERIOD CARDS (CLICK TO SWITCH) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            key: 'daily' as PeriodTab,
            label: 'Day-by-Day View',
            sub: formatDisplayDate(daily.date),
            value: formatCurrency(daily.total, currency),
            meta: `${daily.count} ${daily.count === 1 ? 'item' : 'items'}`,
            explain: '14-day ribbon, categories & receipts',
          },
          {
            key: 'weekly' as PeriodTab,
            label: 'Weekly (Mon–Sun)',
            sub: `${weekly.start.slice(5)} → ${weekly.end.slice(5)}`,
            value: formatCurrency(weekly.total, currency),
            meta: `Avg ${formatCurrency(weekly.dailyAverage, currency)}/day`,
            explain: 'Mon–Sun chart & daily grouped list',
          },
          {
            key: 'monthly' as PeriodTab,
            label: 'Monthly Summary',
            sub: monthly.month,
            value: formatCurrency(monthly.total, currency),
            meta: `${monthly.percentUsed.toFixed(0)}% of budget`,
            explain: 'Calendar grid, 30d trend & members',
          },
          {
            key: 'yearly' as PeriodTab,
            label: `Yearly (${yearly.year})`,
            sub: `Avg ${formatCurrency(yearly.monthlyAverage, currency)}/mo`,
            value: formatCurrency(yearly.total, currency),
            meta: `${yearly.count} entries`,
            explain: '12-month chart & variance table',
          },
        ].map((card) => {
          const active = period === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setPeriod(card.key)}
              className={`text-left p-4 sm:p-5 rounded-3xl border transition-all ${
                active
                  ? 'bg-gradient-to-br from-teal-700 to-teal-900 text-white border-gold-400/50 shadow-xl shadow-teal-900/20 -translate-y-0.5'
                  : 'luxury-card hover:border-teal-400/60 dark:hover:border-teal-600/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold ${
                    active ? 'text-gold-300' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {card.label}
                </span>
                <Clock
                  className={`w-3.5 h-3.5 ${
                    active ? 'text-teal-200' : 'text-slate-400'
                  }`}
                />
              </div>
              <div className="mt-2 text-lg sm:text-2xl font-extrabold tabular-nums truncate">
                {card.value}
              </div>
              <div
                className={`mt-1 text-[11px] font-medium truncate ${
                  active ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {card.sub} • {card.meta}
              </div>
              <div
                className={`mt-1.5 text-[10px] ${
                  active ? 'text-teal-200/80' : 'text-slate-400'
                }`}
              >
                {card.explain}
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. SYNCHRONIZED PERIOD BAR + TIME STEPPERS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 bg-white dark:bg-[#0e1525] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          {(
            [
              { id: 'range', label: `Filter View (${rangePreset})` },
              { id: 'daily', label: 'Day-by-Day' },
              { id: 'weekly', label: 'Weekly (Mon–Sun)' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'yearly', label: 'Yearly' },
            ] as { id: PeriodTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPeriod(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                period === t.id
                  ? 'bg-slate-900 dark:bg-teal-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {period === 'daily' && (
            <div className="flex items-center gap-1 bg-white dark:bg-[#0e1525] border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-sm">
              <button
                type="button"
                onClick={() => onChangeDate(shiftDate(selectedDate, -1))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Previous Day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => onChangeDate(e.target.value)}
                className="px-2 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={() => onChangeDate(shiftDate(selectedDate, 1))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Next Day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {selectedDate !== today && (
                <button
                  type="button"
                  onClick={() => onChangeDate(today)}
                  className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 text-[11px] font-bold"
                >
                  Today
                </button>
              )}
            </div>
          )}

          {period === 'weekly' && (
            <div className="flex items-center gap-1 bg-white dark:bg-[#0e1525] border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-sm">
              <button
                type="button"
                onClick={() => onChangeWeekDate(shiftDate(selectedWeekDate, -7))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Previous Week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                {formatDisplayDate(weekly.start)} – {formatDisplayDate(weekly.end)}
              </span>
              <button
                type="button"
                onClick={() => onChangeWeekDate(shiftDate(selectedWeekDate, 7))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Next Week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onChangeWeekDate(today)}
                className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 text-[11px] font-bold"
              >
                This Week
              </button>
            </div>
          )}

          {period === 'monthly' && (
            <div className="flex items-center gap-1 bg-white dark:bg-[#0e1525] border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-sm">
              <button
                type="button"
                onClick={() => onChangeMonth(shiftMonth(selectedMonth, -1))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1.5 px-2">
                <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => onChangeMonth(e.target.value)}
                  className="text-xs font-bold text-slate-800 dark:text-slate-100 outline-none bg-transparent"
                />
              </div>
              <button
                type="button"
                onClick={() => onChangeMonth(shiftMonth(selectedMonth, 1))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {selectedMonth !== today.slice(0, 7) && (
                <button
                  type="button"
                  onClick={() => onChangeMonth(today.slice(0, 7))}
                  className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 text-[11px] font-bold"
                >
                  Current
                </button>
              )}
            </div>
          )}

          {period === 'yearly' && (
            <div className="flex items-center gap-1 bg-white dark:bg-[#0e1525] border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-sm">
              <button
                type="button"
                onClick={() => onChangeYear(selectedYear - 1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Previous Year"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => onChangeYear(selectedYear + 1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Next Year"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* 4.0 FINANCIAL RANGE FILTER VIEW (0D/7D/MTD/30D/QTD/90D/6M/YTD/1Y) */}
      {/* ================================================================= */}
      {period === 'range' && (
        <div className="space-y-5">
          {/* Range Timeline Trend Chart */}
          <div className="luxury-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {range.label} Spending Timeline ({range.bucketMode === 'day' ? 'Daily' : 'Monthly'} View)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatDisplayDate(range.start)} → {formatDisplayDate(range.end)} • Total:{' '}
                  <strong className="text-teal-700 dark:text-teal-400 tabular-nums">
                    {formatCurrency(range.total, currency)}
                  </strong>{' '}
                  across {range.count} entries
                  {range.bucketMode === 'day' ? ' — click any date point to inspect that day' : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={rangeExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </a>
                <a
                  href={rangeExportXls}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Excel
                </a>
              </div>
            </div>
            <RangeTimelineChart
              data={range.timeline}
              bucketMode={range.bucketMode}
              currency={currency}
              onSelectDate={(d) => jumpToDay(d)}
            />
          </div>

          {/* Range Category Donut + Member & Payment Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 luxury-card p-5 sm:p-6">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
                Category Breakdown ({range.label})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Exact rupee share for {formatDisplayDate(range.start)} –{' '}
                {formatDisplayDate(range.end)}
              </p>
              <CategoryPieChart
                data={range.byCategory}
                currency={currency}
                totalLabel={rangePreset}
                totalAmount={range.total}
              />
            </div>

            <div className="luxury-card p-5 sm:p-6 space-y-6">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
                  Who Spent How Much? ({rangePreset})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Household contributions in this exact date window
                </p>
                <MemberBreakdownList
                  members={range.byMember}
                  currency={currency}
                  onSelectMember={onFilterByMember}
                />
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <PaymentMixBlock
                  items={range.byPaymentMethod}
                  currency={currency}
                  title={`Payment Channels (${rangePreset})`}
                />
              </div>
            </div>
          </div>

          {/* Range Itemized Transactions Table */}
          <div className="luxury-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Transactions in {range.label} ({range.count} entries)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Showing {showAllRangeItems ? range.items.length : Math.min(15, range.items.length)}{' '}
                  of {range.items.length} records • Total:{' '}
                  <strong className="text-teal-700 dark:text-teal-400 tabular-nums">
                    {formatCurrency(range.total, currency)}
                  </strong>
                </p>
              </div>
              {range.items.length > 15 && (
                <button
                  type="button"
                  onClick={() => setShowAllRangeItems((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 text-xs font-bold hover:bg-teal-100 dark:hover:bg-teal-900/60 transition"
                >
                  {showAllRangeItems ? 'Show Top 15' : `Show All ${range.items.length} Entries`}
                </button>
              )}
            </div>

            {range.items.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                No transactions found between {formatDisplayDate(range.start)} and{' '}
                {formatDisplayDate(range.end)}.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(showAllRangeItems ? range.items : range.items.slice(0, 15)).map((exp) => {
                  const meta = CATEGORY_META[exp.category] || CATEGORY_META.Miscellaneous;
                  return (
                    <div
                      key={exp.expense_id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: exp.paid_by_color }}
                        >
                          {exp.paid_by_name.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                              {exp.item_name}
                            </span>
                            {exp.is_recurring === 1 && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
                                <Repeat className="w-2.5 h-2.5" />
                                Monthly
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                            <button
                              type="button"
                              onClick={() => jumpToDay(exp.expense_date)}
                              className="font-semibold text-teal-700 dark:text-teal-400 hover:underline tabular-nums"
                            >
                              {formatDisplayDate(exp.expense_date)}
                            </button>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${meta.bg} ${meta.text}`}
                            >
                              {exp.category}
                            </span>
                            <span>{exp.paid_by_name}</span>
                            <span>•</span>
                            <span>{exp.payment_method}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(exp.amount, currency)}
                        </span>
                        {canEdit(exp) && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditExpense(exp)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950"
                              title="Edit"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteExpense(exp)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 4A. FULL DETAILED DAY-BY-DAY VIEW (EVERYTHING UPDATES IN SYNC!)   */}
      {/* ================================================================= */}
      {period === 'daily' && (
        <div className="space-y-5">
          {/* Interactive 14-Day Horizontal Date Ribbon */}
          <div className="luxury-card p-4">
            <div className="flex items-center justify-between mb-3 px-1">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Interactive Day-by-Day Strip
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Click any date below — Hero totals, Category Chart, Members, Payment Channels, and Receipts update instantly together
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChangeDate(shiftDate(selectedDate, -7))}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950 text-slate-600 dark:text-slate-300"
                >
                  ← 7 Days
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDate(shiftDate(selectedDate, 7))}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950 text-slate-600 dark:text-slate-300"
                >
                  +7 Days →
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 lg:grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5 overflow-x-auto pb-1">
              {daily.dayStrip.map((d) => (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => onChangeDate(d.date)}
                  className={`flex flex-col items-center justify-between p-2 rounded-2xl border text-center transition-all min-w-[66px] ${
                    d.isSelected
                      ? 'bg-gradient-to-b from-teal-700 to-teal-900 text-white border-gold-400/70 shadow-md scale-[1.03]'
                      : d.total > 0
                      ? 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 hover:border-teal-400 text-slate-800 dark:text-slate-100'
                      : 'bg-white dark:bg-slate-900/40 border-slate-100 dark:border-slate-800/80 hover:border-slate-300 text-slate-400'
                  }`}
                >
                  <span
                    className={`text-[10px] font-bold uppercase ${
                      d.isSelected ? 'text-gold-300' : 'text-slate-400'
                    }`}
                  >
                    {d.isToday ? 'Today' : d.weekdayShort}
                  </span>
                  <span className="text-sm font-extrabold leading-tight mt-0.5 tabular-nums">
                    {d.dayNum}
                  </span>
                  <span
                    className={`text-[9px] font-medium ${
                      d.isSelected ? 'text-teal-200' : 'text-slate-400'
                    }`}
                  >
                    {d.monthShort}
                  </span>
                  <span
                    className={`mt-1.5 text-[10px] font-bold tabular-nums truncate w-full px-1 py-0.5 rounded-md ${
                      d.isSelected
                        ? 'bg-white/15 text-white'
                        : d.total > 0
                        ? 'bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {d.total > 0
                      ? d.total >= 1000
                        ? `${(d.total / 1000).toFixed(1)}k`
                        : `${d.total}`
                      : '—'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Daily Itemized Receipts + Live Category / Member / Payment Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Full Itemized Receipts for Selected Day */}
            <div className="lg:col-span-2 luxury-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      Detailed Purchases — {formatDisplayDate(daily.date)}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Total{' '}
                    <strong className="text-teal-700 dark:text-teal-400 tabular-nums">
                      {formatCurrency(daily.total, currency)}
                    </strong>{' '}
                    across {daily.count} {daily.count === 1 ? 'item' : 'items'} •{' '}
                    {dayDiff <= 0 ? '↓' : '↑'}{' '}
                    {formatCurrency(Math.abs(dayDiff), currency)} vs previous day
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onQuickAdd(daily.date)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold transition"
                >
                  <Plus className="w-4 h-4" />
                  Add for {daily.date.slice(5)}
                </button>
              </div>

              {daily.items.length === 0 ? (
                <div className="py-12 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                  <Wallet className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                    No expenses recorded on {formatDisplayDate(daily.date)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Click any highlighted date in the 14-day strip above or log a new expense for this date.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {daily.items.map((exp) => {
                    const meta = CATEGORY_META[exp.category] || CATEGORY_META.Miscellaneous;
                    const pctOfDay =
                      daily.total > 0 ? ((exp.amount / daily.total) * 100).toFixed(0) : '0';
                    return (
                      <div
                        key={exp.expense_id}
                        className="py-4 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-sm"
                            style={{ backgroundColor: exp.paid_by_color }}
                            title={`Paid by ${exp.paid_by_name}`}
                          >
                            {exp.paid_by_name.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                {exp.item_name}
                              </span>
                              {exp.is_recurring === 1 && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
                                  <Repeat className="w-2.5 h-2.5" />
                                  Recurring
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${meta.bg} ${meta.text}`}
                              >
                                {exp.category}
                              </span>
                              <span>Paid by {exp.paid_by_name}</span>
                              <span>•</span>
                              <span>{exp.payment_method}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                              {formatCurrency(exp.amount, currency)}
                            </div>
                            <div className="text-[10px] text-slate-400 tabular-nums">
                              {pctOfDay}% of day
                            </div>
                          </div>
                          {canEdit(exp) && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditExpense(exp)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950"
                                title="Edit"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteExpense(exp)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column: Who Paid Today + Payment Channels Today */}
            <div className="space-y-5">
              <div className="luxury-card p-5">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-1">
                  Who Paid on {formatDisplayDate(daily.date)}?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Member spending synced to this exact day
                </p>
                <MemberBreakdownList
                  members={daily.byMember}
                  currency={currency}
                  onSelectMember={onFilterByMember}
                />
              </div>

              <div className="luxury-card p-5">
                <PaymentMixBlock
                  items={daily.byPaymentMethod}
                  currency={currency}
                  title={`Payment Mix (${daily.date.slice(5)})`}
                />
              </div>
            </div>
          </div>

          {/* Daily Category Chart + Rolling 30-Day Context */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="luxury-card p-5 sm:p-6">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-1">
                Category Breakdown — {formatDisplayDate(daily.date)}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Exact category share for the selected date
              </p>
              <CategoryPieChart
                data={daily.byCategory}
                currency={currency}
                totalLabel={daily.date.slice(5)}
                totalAmount={daily.total}
              />
            </div>

            <div className="luxury-card p-5 sm:p-6">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-1">
                30-Day Rolling Context (Up to {formatDisplayDate(daily.date)})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Click any date peak on the curve to jump straight to that day
              </p>
              <SpendingTrendAreaChart
                data={recent30DaysTrend}
                currency={currency}
                onSelectDate={(d) => onChangeDate(d)}
              />
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 4B. FULL DETAILED WEEKLY VIEW (MON–SUN)                           */}
      {/* ================================================================= */}
      {period === 'weekly' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 luxury-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Monday to Sunday Spending Chart
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click any weekday bar (Mon–Sun) to open that exact day&apos;s full breakdown
                  </p>
                </div>
                <div
                  className={`text-xs font-bold px-3 py-1 rounded-full tabular-nums ${
                    weekDiff <= 0
                      ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {weekDiff <= 0 ? '↓' : '↑'}{' '}
                  {formatCurrency(Math.abs(weekDiff), currency)} vs prev week
                </div>
              </div>
              <WeeklyBarChart
                days={weekly.days}
                currency={currency}
                onSelectDate={(d) => jumpToDay(d)}
              />
            </div>

            <div className="luxury-card p-5 sm:p-6 space-y-5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-1">
                  Weekly Member Breakdown
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Who spent how much during this week
                </p>
                <MemberBreakdownList
                  members={weekly.byMember}
                  currency={currency}
                  onSelectMember={onFilterByMember}
                />
              </div>
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <PaymentMixBlock
                  items={weekly.byPaymentMethod}
                  currency={currency}
                  title="Weekly Payment Channels"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="luxury-card p-5 sm:p-6">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-1">
                Weekly Category Distribution
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Category totals from {formatDisplayDate(weekly.start)} to{' '}
                {formatDisplayDate(weekly.end)}
              </p>
              <CategoryPieChart
                data={weekly.byCategory}
                currency={currency}
                totalLabel="Week"
                totalAmount={weekly.total}
              />
            </div>

            {/* Day-by-Day Grouped Mon–Sun Ledger */}
            <div className="luxury-card p-5 sm:p-6">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-1">
                Day-by-Day Weekly Breakdown ({weekly.count} entries)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Click any day header to open its full daily view
              </p>
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {weekly.days.map((day) => {
                  const dayEntries = weekly.items.filter(
                    (e) => e.expense_date === day.date
                  );
                  return (
                    <div
                      key={day.date}
                      className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3"
                    >
                      <button
                        type="button"
                        onClick={() => jumpToDay(day.date)}
                        className="w-full flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white hover:text-teal-700 dark:hover:text-teal-400 transition"
                      >
                        <span>
                          {day.label}{' '}
                          <span className="font-normal text-slate-400">
                            ({day.date})
                          </span>
                        </span>
                        <span className="tabular-nums text-teal-700 dark:text-teal-400">
                          {formatCurrency(day.total, currency)} ({day.count})
                        </span>
                      </button>
                      {dayEntries.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-1.5">
                          {dayEntries.map((item) => (
                            <div
                              key={item.expense_id}
                              className="flex items-center justify-between text-[11px] gap-2"
                            >
                              <span className="text-slate-600 dark:text-slate-300 truncate">
                                {item.item_name}{' '}
                                <span className="text-slate-400">
                                  • {item.paid_by_name}
                                </span>
                              </span>
                              <span className="font-bold text-slate-800 dark:text-slate-100 tabular-nums shrink-0">
                                {formatCurrency(item.amount, currency)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 4C. FULL DETAILED MONTHLY VIEW (CALENDAR HEATMAP + TRENDS)        */}
      {/* ================================================================= */}
      {period === 'monthly' && (
        <div className="space-y-5">
          {/* Interactive Day-by-Day Monthly Calendar Activity Grid */}
          <div className="luxury-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {monthly.month} Day-by-Day Calendar Spending Grid
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every calendar day of {monthly.month} at a glance — click any day tile to open its full Day-by-Day breakdown
                </p>
              </div>
              <span className="text-[11px] font-bold text-teal-700 dark:text-teal-400">
                {monthly.count} transactions this month
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-10 gap-2">
              {monthly.dailyTimeline.map((d) => {
                const isSelected = d.date === selectedDate;
                const intensity =
                  d.total >= 20000
                    ? 'bg-teal-700/15 dark:bg-teal-500/25 border-teal-500/50'
                    : d.total >= 5000
                    ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800'
                    : d.total > 0
                    ? 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                    : 'bg-white dark:bg-slate-900/30 border-slate-100 dark:border-slate-800/70 opacity-65';

                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => jumpToDay(d.date)}
                    className={`p-2.5 rounded-2xl border text-left transition hover:scale-[1.03] hover:border-gold-400 ${
                      isSelected ? 'ring-2 ring-gold-400 border-gold-400' : ''
                    } ${intensity}`}
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-extrabold text-slate-800 dark:text-white">
                        {d.day}
                      </span>
                      <span className="text-slate-400">{d.weekdayShort}</span>
                    </div>
                    <div className="mt-1.5 text-[11px] font-extrabold text-teal-800 dark:text-teal-300 tabular-nums truncate">
                      {d.total > 0 ? formatCurrency(d.total, currency) : '—'}
                    </div>
                    <div className="text-[9px] text-slate-400">
                      {d.count > 0 ? `${d.count} ${d.count === 1 ? 'item' : 'items'}` : 'No spend'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 30-Day Trend & Cumulative Budget Pace */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="luxury-card p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  30-Day Time-to-Time Spending Trend
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any day on the chart to inspect that exact date
                </p>
              </div>
              <SpendingTrendAreaChart
                data={recent30DaysTrend}
                currency={currency}
                onSelectDate={(d) => jumpToDay(d)}
              />
            </div>

            <div className="luxury-card p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {monthly.month} Cumulative Spend vs Budget Limit
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Running cumulative total from Day 1 against your{' '}
                  {formatCurrency(monthly.budget, currency)} cap
                </p>
              </div>
              <MonthlyCumulativeChart
                data={monthly.dailyTimeline}
                monthlyBudget={monthly.budget}
                currency={currency}
              />
            </div>
          </div>

          {/* Category Donut + Who Spent How Much + Payment Mix */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 luxury-card p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Category Spending Breakdown ({monthly.month})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Exact rupee share and transaction count across all 8 departments
                </p>
              </div>
              <CategoryPieChart
                data={monthly.byCategory}
                currency={currency}
                totalLabel={monthly.month}
                totalAmount={monthly.total}
              />
            </div>

            <div className="luxury-card p-5 sm:p-6 space-y-6">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
                  Who Spent How Much?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Click any family member to filter their expenses
                </p>
                <MemberBreakdownList
                  members={monthly.byMember}
                  currency={currency}
                  onSelectMember={onFilterByMember}
                />
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <PaymentMixBlock
                  items={monthly.byPaymentMethod}
                  currency={currency}
                  title="Monthly Payment Channels"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 4D. FULL DETAILED YEARLY VIEW                                     */}
      {/* ================================================================= */}
      {period === 'yearly' && (
        <div className="space-y-5">
          <div className="luxury-card p-5 sm:p-6">
            <div className="mb-4">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {yearly.year} Month-by-Month Financial Comparison
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Full calendar year spending vs monthly budget limit (use arrows above to compare{' '}
                {yearly.year - 1} vs {yearly.year})
              </p>
            </div>
            <YearlyBarChart
              months={yearly.months}
              monthlyBudget={yearly.monthlyBudget}
              currency={currency}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 luxury-card p-5 sm:p-6">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
                {yearly.year} Annual Category Distribution
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Full-year breakdown across all 8 categories
              </p>
              <CategoryPieChart
                data={yearly.byCategory}
                currency={currency}
                totalLabel={String(yearly.year)}
                totalAmount={yearly.total}
              />
            </div>

            <div className="luxury-card p-5 sm:p-6 space-y-6">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
                  {yearly.year} Member Contributions
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Total contributed by each family member in {yearly.year}
                </p>
                <MemberBreakdownList
                  members={yearly.byMember}
                  currency={currency}
                  onSelectMember={onFilterByMember}
                />
              </div>
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <PaymentMixBlock
                  items={yearly.byPaymentMethod}
                  currency={currency}
                  title={`${yearly.year} Payment Channels`}
                />
              </div>
            </div>
          </div>

          {/* Complete 12-Month Summary Table */}
          <div className="luxury-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {yearly.year} Complete Monthly Ledger Summary
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any month row to jump straight into that month&apos;s detailed calendar and charts
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <th className="py-3 px-5">Month</th>
                    <th className="py-3 px-4">Entries</th>
                    <th className="py-3 px-4 text-right">Total Spent</th>
                    <th className="py-3 px-4 text-right">Monthly Budget</th>
                    <th className="py-3 px-4 text-right">Savings / Variance</th>
                    <th className="py-3 px-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {yearly.months.map((m) => {
                    const over = m.total > m.budget && m.budget > 0;
                    return (
                      <tr
                        key={m.monthKey}
                        onClick={() => {
                          onChangeMonth(m.monthKey);
                          setPeriod('monthly');
                        }}
                        className="hover:bg-teal-50/40 dark:hover:bg-slate-800/60 cursor-pointer transition"
                      >
                        <td className="py-3 px-5 font-bold text-slate-900 dark:text-white">
                          {m.label} {yearly.year}
                        </td>
                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400 tabular-nums">
                          {m.count}
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(m.total, currency)}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatCurrency(m.budget, currency)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-bold tabular-nums ${
                            m.total === 0
                              ? 'text-slate-400'
                              : over
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {m.total === 0
                            ? '—'
                            : `${m.variance >= 0 ? '+' : ''}${formatCurrency(
                                m.variance,
                                currency
                              )}`}
                        </td>
                        <td className="py-3 px-5 text-right">
                          {m.total === 0 ? (
                            <span className="text-[11px] text-slate-400">No data</span>
                          ) : over ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                              Over Budget
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                              On Track
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. SMART INSIGHTS + PLAIN-LANGUAGE GUIDE */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-gold-500" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Smart Financial Insights ({monthly.month})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline"
          >
            <BookOpen className="w-3.5 h-3.5" />
            {showGuide ? 'Hide Explanation Guide' : 'Har Section Ki Explanation'}
            {showGuide ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {showGuide && (
          <div className="luxury-card p-5 border-gold-300/70 dark:border-gold-600/30 bg-gold-50/50 dark:bg-gold-950/10">
            <div className="flex items-center gap-2 mb-3">
              <Info className="w-4 h-4 text-gold-600 dark:text-gold-400" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-gold-700 dark:text-gold-300">
                Complete Dashboard Guide
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white mb-1">
                  1. Synchronized Day-by-Day
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Selecting any date in the 14-day strip or date picker updates the Hero Banner,
                  Category Chart, Members, Payment Mix, Weekly/Monthly context, and Receipts together.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white mb-1">
                  2. Weekly Mon–Sun Drilldown
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Click any weekday bar on the Mon–Sun chart or any day header in the grouped list
                  to immediately jump to that day&apos;s itemized expenses.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white mb-1">
                  3. Monthly Calendar & Pace
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  The Monthly Calendar highlights high-spend days across Days 1–31, while the
                  Cumulative Pace chart tracks your running total against your monthly budget cap.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white mb-1">
                  4. Recurring & Export Backup
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Recurring monthly bills auto-log every month, and you can download Monthly,
                  Yearly, or Filtered spreadsheets as CSV or Excel (.xls) anytime.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {insights.map((ins) => {
            const toneStyles =
              ins.tone === 'positive'
                ? 'border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-200'
                : ins.tone === 'warning'
                ? 'border-amber-200/80 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/25 text-amber-900 dark:text-amber-200'
                : ins.tone === 'danger'
                ? 'border-rose-200/80 dark:border-rose-900/70 bg-rose-50/50 dark:bg-rose-950/25 text-rose-900 dark:text-rose-200'
                : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0e1525] text-slate-900 dark:text-slate-100';

            return (
              <div key={ins.id} className={`rounded-2xl border p-4 ${toneStyles}`}>
                <div className="text-xs font-extrabold">{ins.title}</div>
                <p className="text-[11px] opacity-85 mt-1 leading-relaxed">
                  {ins.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. ALL-TIME EXECUTIVE FOOTER STRIP */}
      <div className="luxury-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-slate-900 dark:text-white">
              Complete Archive Summary ({allTime.count} total records •{' '}
              {formatCurrency(allTime.total, currency)})
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              History: {allTime.earliestDate ? formatDisplayDate(allTime.earliestDate) : '—'} →{' '}
              {allTime.latestDate ? formatDisplayDate(allTime.latestDate) : '—'} • Avg ticket:{' '}
              {formatCurrency(allTime.averageTransaction, currency)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          {allTime.topCategory && (
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                Top All-Time Category
              </span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {allTime.topCategory.category} ({allTime.topCategory.percentage.toFixed(0)}%)
              </span>
            </div>
          )}
          {allTime.topMember && (
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                Top Contributor
              </span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {allTime.topMember.name} ({formatCurrency(allTime.topMember.total, currency)})
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
