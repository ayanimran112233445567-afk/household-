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
} from 'lucide-react';
import {
  CATEGORY_META,
  formatCurrency,
  formatDisplayDate,
  getTodayISO,
} from '@/lib/constants';
import type {
  AnalyticsSummary,
  ExpenseWithUser,
  FamilyRecord,
  UserRecord,
} from '@/lib/types';
import {
  CategoryPieChart,
  MemberBreakdownList,
  MonthlyCumulativeChart,
  SpendingTrendAreaChart,
  WeeklyBarChart,
  YearlyBarChart,
} from './ChartsPanel';

interface DashboardTabProps {
  summary: AnalyticsSummary;
  family: FamilyRecord;
  currentUser: UserRecord;
  selectedDate: string;
  selectedWeekDate: string;
  selectedMonth: string;
  selectedYear: number;
  onChangeDate: (d: string) => void;
  onChangeWeekDate: (d: string) => void;
  onChangeMonth: (m: string) => void;
  onChangeYear: (y: number) => void;
  onQuickAdd: () => void;
  onEditExpense: (expense: ExpenseWithUser) => void;
  onDeleteExpense: (expense: ExpenseWithUser) => void;
  onFilterByMember: (userId: string) => void;
}

type PeriodTab = 'daily' | 'weekly' | 'monthly' | 'yearly';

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

export default function DashboardTab({
  summary,
  family,
  currentUser,
  selectedDate,
  selectedWeekDate,
  selectedMonth,
  selectedYear,
  onChangeDate,
  onChangeWeekDate,
  onChangeMonth,
  onChangeYear,
  onQuickAdd,
  onEditExpense,
  onDeleteExpense,
  onFilterByMember,
}: DashboardTabProps) {
  const [period, setPeriod] = useState<PeriodTab>('monthly');
  const [showGuide, setShowGuide] = useState(false);

  const currency = family.currency;
  const today = getTodayISO();
  const { daily, weekly, monthly, yearly, allTime, recent30DaysTrend, insights } = summary;

  function canEdit(exp: ExpenseWithUser) {
    return (
      exp.user_id === currentUser.user_id ||
      exp.created_by === currentUser.user_id ||
      currentUser.role === 'Admin'
    );
  }

  const budgetBarColor =
    monthly.status === 'over_budget'
      ? 'from-rose-500 to-rose-400'
      : monthly.status === 'warning'
      ? 'from-amber-500 to-gold-400'
      : 'from-teal-400 via-emerald-400 to-gold-400';

  const weekDiff = weekly.total - weekly.previousWeekTotal;
  const dayDiff = daily.total - daily.previousDayTotal;

  return (
    <div className="space-y-6">
      {/* 1. LUXURY EXECUTIVE HERO WEALTH COMMAND CARD */}
      <div className="luxury-hero text-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-900/20 border border-teal-800/40 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-gold-400/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-teal-400/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-gold-300 bg-gold-400/15 border border-gold-400/30 px-3 py-1 rounded-full">
                  <Crown className="w-3.5 h-3.5" />
                  {family.family_name} • Private Ledger
                </span>
                <span className="text-xs text-teal-200/80 font-medium">
                  Active Month: {monthly.month} ({currency})
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-3 flex-wrap">
                <span className="text-3xl sm:text-5xl font-extrabold tracking-tight tabular-nums">
                  {formatCurrency(monthly.total, currency)}
                </span>
                <span className="text-sm text-teal-100/75 font-medium tabular-nums">
                  spent of {formatCurrency(monthly.budget, currency)} monthly budget
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-300 max-w-2xl leading-relaxed">
                Complete live summary of your household finances — combining daily cash, card,
                bank transfer, and automated recurring monthly bills into one real-time balance.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {monthly.status === 'over_budget' ? (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-rose-500/20 text-rose-200 border border-rose-400/30 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4" />
                  Over by {formatCurrency(Math.abs(monthly.remaining), currency)}
                </div>
              ) : monthly.status === 'warning' ? (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-500/20 text-amber-200 border border-amber-400/30 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4" />
                  {formatCurrency(monthly.remaining, currency)} left ({monthly.percentUsed.toFixed(0)}%)
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  {formatCurrency(monthly.remaining, currency)} remaining
                </div>
              )}

              <button
                type="button"
                onClick={onQuickAdd}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-slate-950 font-extrabold text-xs shadow-lg shadow-gold-500/25 transition"
              >
                <Plus className="w-4 h-4" />
                Log Expense
              </button>
            </div>
          </div>

          {/* Luxury Progress Bar */}
          <div>
            <div className="h-3 rounded-full bg-white/10 overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${budgetBarColor} transition-all duration-700`}
                style={{ width: `${Math.min(100, monthly.percentUsed)}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span>
                <strong className="text-white tabular-nums">
                  {monthly.percentUsed.toFixed(1)}%
                </strong>{' '}
                of monthly limit utilized • {monthly.count} transactions logged in {monthly.month}
              </span>
              <span className="inline-flex items-center gap-1.5 text-gold-300 font-semibold">
                <Repeat className="w-3.5 h-3.5" />
                {summary.recurringCount} automated recurring bills (
                {formatCurrency(summary.recurringMonthlyTotal, currency)}/mo)
              </span>
            </div>
          </div>

          {/* 4 Executive Sub-Metrics inside Hero (with clear explanations) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
              <div className="text-[11px] font-semibold text-teal-200/80">
                Safe Daily Allowance
              </div>
              <div className="text-lg font-extrabold tabular-nums mt-1 text-gold-300">
                {monthly.safeDailySpend > 0
                  ? formatCurrency(monthly.safeDailySpend, currency)
                  : formatCurrency(0, currency)}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {monthly.daysRemaining > 0
                  ? `Per day for remaining ${monthly.daysRemaining} days`
                  : 'Period completed'}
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
                Projected month-end: {formatCurrency(monthly.projectedMonthTotal, currency)}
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
                All-Time Ledger Total
              </div>
              <div className="text-lg font-extrabold tabular-nums mt-1 text-white">
                {formatCurrency(allTime.total, currency)}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {allTime.count} entries ({allTime.earliestDate?.slice(0, 7) || '—'} →{' '}
                {allTime.latestDate?.slice(0, 7) || '—'})
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. SMART EXECUTIVE INSIGHTS & EXPLANATIONS */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-gold-500" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Complete Financial Summary & Smart Insights
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline"
          >
            <BookOpen className="w-3.5 h-3.5" />
            {showGuide ? 'Hide Dashboard Guide' : 'How Every Metric Works'}
            {showGuide ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Collapsible Plain-Language Explanation Guide */}
        {showGuide && (
          <div className="luxury-card p-5 border-gold-300/70 dark:border-gold-600/30 bg-gold-50/50 dark:bg-gold-950/10">
            <div className="flex items-center gap-2 mb-3">
              <Info className="w-4 h-4 text-gold-600 dark:text-gold-400" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-gold-700 dark:text-gold-300">
                Metric Guide — Har Section Ki Tafseel
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white mb-1">
                  1. Daily & Weekly Views
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Use the Previous / Next date arrows to inspect any individual day or any
                  Monday–Sunday week across your entire 2-year history.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white mb-1">
                  2. Safe Daily Allowance
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Divides your remaining monthly budget by the days left in the month so your
                  family knows the exact daily spending limit to stay under budget.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white mb-1">
                  3. Recurring Monthly Bills
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Fixed bills like Rent, Wi-Fi, and School Tuition marked as Recurring are
                  automatically logged every month without manual re-entry.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white mb-1">
                  4. Time-to-Time Trends
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Click any point on the 30-Day Trend chart or any month in the Yearly Table to
                  jump directly to that exact day or month&apos;s itemized spending.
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

      {/* 3. FOUR INTERACTIVE PERIOD SUMMARY CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            key: 'daily' as PeriodTab,
            label: 'Daily Summary',
            sub: formatDisplayDate(daily.date),
            value: formatCurrency(daily.total, currency),
            meta: `${daily.count} ${daily.count === 1 ? 'item' : 'items'}`,
            explain: 'Click for day-by-day breakdown',
          },
          {
            key: 'weekly' as PeriodTab,
            label: 'Weekly (Mon–Sun)',
            sub: `${weekly.start.slice(5)} → ${weekly.end.slice(5)}`,
            value: formatCurrency(weekly.total, currency),
            meta: `Avg ${formatCurrency(weekly.dailyAverage, currency)}/day`,
            explain: 'Click for Mon–Sun chart',
          },
          {
            key: 'monthly' as PeriodTab,
            label: 'Monthly Summary',
            sub: monthly.month,
            value: formatCurrency(monthly.total, currency),
            meta: `${monthly.percentUsed.toFixed(0)}% of budget`,
            explain: 'Categories, pace & members',
          },
          {
            key: 'yearly' as PeriodTab,
            label: `Yearly (${yearly.year})`,
            sub: `Avg ${formatCurrency(yearly.monthlyAverage, currency)}/mo`,
            value: formatCurrency(yearly.total, currency),
            meta: `${yearly.count} entries`,
            explain: '12-month full-year comparison',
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

      {/* 4. TIME-TO-TIME PERIOD SWITCHER & STEPPING CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-white dark:bg-[#0e1525] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          {(
            [
              { id: 'daily', label: 'Daily View' },
              { id: 'weekly', label: 'Weekly (Mon–Sun)' },
              { id: 'monthly', label: 'Monthly View' },
              { id: 'yearly', label: 'Yearly View' },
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

        {/* Rich Time-to-Time Navigation Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {period === 'daily' && (
            <div className="flex items-center gap-1 bg-white dark:bg-[#0e1525] border border-slate-200 dark:border-slate-800 rounded-xl p-1">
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
            <div className="flex items-center gap-1 bg-white dark:bg-[#0e1525] border border-slate-200 dark:border-slate-800 rounded-xl p-1">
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
            <div className="flex items-center gap-1 bg-white dark:bg-[#0e1525] border border-slate-200 dark:border-slate-800 rounded-xl p-1">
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
            <div className="flex items-center gap-1 bg-white dark:bg-[#0e1525] border border-slate-200 dark:border-slate-800 rounded-xl p-1">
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

      {/* 5A. DAILY VIEW */}
      {period === 'daily' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 luxury-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Daily Ledger — {formatDisplayDate(daily.date)}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Spent{' '}
                  <strong className="text-teal-700 dark:text-teal-400 tabular-nums">
                    {formatCurrency(daily.total, currency)}
                  </strong>{' '}
                  across {daily.count} {daily.count === 1 ? 'entry' : 'entries'} (
                  {dayDiff <= 0 ? '↓' : '↑'}{' '}
                  {formatCurrency(Math.abs(dayDiff), currency)} vs previous day).
                </p>
              </div>
              <button
                type="button"
                onClick={onQuickAdd}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold transition"
              >
                <Plus className="w-4 h-4" />
                Add Expense
              </button>
            </div>

            {daily.items.length === 0 ? (
              <div className="py-12 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                <Wallet className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                  No expenses logged on {formatDisplayDate(daily.date)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Use the Previous/Next Day arrows above to inspect surrounding dates, or add a new purchase.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {daily.items.map((exp) => {
                  const meta = CATEGORY_META[exp.category] || CATEGORY_META.Other;
                  return (
                    <div
                      key={exp.expense_id}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-sm"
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
                                Recurring
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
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

          <div className="luxury-card p-5 sm:p-6">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-1">
              Day&apos;s Category Mix
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              How {formatDisplayDate(daily.date)} spending was distributed
            </p>
            {daily.byCategory.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                Select a date with transactions to inspect its category split.
              </p>
            ) : (
              <div className="space-y-3">
                {daily.byCategory.map((c) => (
                  <div key={c.category}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {c.category}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatCurrency(c.total, currency)} ({c.percentage.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${c.percentage}%`, backgroundColor: c.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5B. WEEKLY VIEW (MON-SUN) */}
      {period === 'weekly' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 luxury-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Monday to Sunday Spending Activity
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Total:{' '}
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(weekly.total, currency)}
                  </strong>{' '}
                  • Daily average:{' '}
                  <strong className="text-teal-700 dark:text-teal-400 tabular-nums">
                    {formatCurrency(weekly.dailyAverage, currency)}/day
                  </strong>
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
            <WeeklyBarChart days={weekly.days} currency={currency} />
          </div>

          <div className="luxury-card p-5 sm:p-6">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
              Week&apos;s Transactions ({weekly.count})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Every purchase logged from Monday through Sunday
            </p>
            {weekly.items.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No expenses logged in this week.
              </p>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {weekly.items.map((exp) => (
                  <div
                    key={exp.expense_id}
                    className="flex items-center justify-between gap-2 text-xs pb-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {exp.item_name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatDisplayDate(exp.expense_date)} • {exp.paid_by_name}
                      </div>
                    </div>
                    <span className="font-extrabold text-slate-900 dark:text-white tabular-nums shrink-0">
                      {formatCurrency(exp.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5C. MONTHLY VIEW (COMPREHENSIVE SUMMARY + TIME-TO-TIME TREND) */}
      {period === 'monthly' && (
        <div className="space-y-5">
          {/* 30-Day Time-to-Time Spending Trend & Cumulative Budget Pace */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="luxury-card p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  30-Day Time-to-Time Spending Trend
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Day-by-day activity over the past 30 days — click any peak to inspect that exact day
                </p>
              </div>
              <SpendingTrendAreaChart
                data={recent30DaysTrend}
                currency={currency}
                onSelectDate={(d) => {
                  onChangeDate(d);
                  setPeriod('daily');
                }}
              />
            </div>

            <div className="luxury-card p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {monthly.month} Cumulative Spend vs Budget Limit
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tracks how your running total builds from Day 1 against your{' '}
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
                  Exact rupee share and transaction count across all household departments
                </p>
              </div>
              <CategoryPieChart
                data={monthly.byCategory}
                currency={currency}
                totalLabel={monthly.month}
                totalAmount={monthly.total}
              />
            </div>

            <div className="luxury-card p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Who Spent How Much?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any family member to filter all their entries
                </p>
              </div>
              <MemberBreakdownList
                members={monthly.byMember}
                currency={currency}
                onSelectMember={onFilterByMember}
              />

              {monthly.byPaymentMethod.length > 0 && (
                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-3">
                    Payment Channels Explained
                  </div>
                  <div className="space-y-2.5">
                    {monthly.byPaymentMethod.map((pm) => (
                      <div key={pm.method} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600 dark:text-slate-300 font-medium">
                            {pm.method} ({pm.count})
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {formatCurrency(pm.total, currency)} ({pm.percentage.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-teal-500"
                            style={{ width: `${pm.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5D. YEARLY VIEW (2-YEAR SUPPORT + MONTH-BY-MONTH TABLE) */}
      {period === 'yearly' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="luxury-card p-4 sm:p-5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Total {yearly.year} Spend
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {formatCurrency(yearly.total, currency)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {yearly.previousYearTotal > 0
                  ? `${yearly.year - 1}: ${formatCurrency(yearly.previousYearTotal, currency)}`
                  : `${yearly.count} logged entries`}
              </div>
            </div>

            <div className="luxury-card p-4 sm:p-5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Monthly Average
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-teal-700 dark:text-teal-400 mt-1 tabular-nums">
                {formatCurrency(yearly.monthlyAverage, currency)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Target limit: {formatCurrency(yearly.monthlyBudget, currency)}/mo
              </div>
            </div>

            <div className="luxury-card p-4 sm:p-5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Annual Budget Variance
              </div>
              <div
                className={`text-xl sm:text-2xl font-extrabold mt-1 tabular-nums ${
                  yearly.annualSavings >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {yearly.annualSavings >= 0 ? '+' : ''}
                {formatCurrency(yearly.annualSavings, currency)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {yearly.annualSavings >= 0 ? 'Saved under annual budget' : 'Over annual budget'}
              </div>
            </div>

            <div className="luxury-card p-4 sm:p-5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Peak vs Lowest Month
              </div>
              <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-1.5 tabular-nums">
                High: {yearly.highestMonth ? `${yearly.highestMonth.month} (${formatCurrency(yearly.highestMonth.total, currency)})` : '—'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Low: {yearly.lowestMonth ? `${yearly.lowestMonth.month} (${formatCurrency(yearly.lowestMonth.total, currency)})` : '—'}
              </div>
            </div>
          </div>

          <div className="luxury-card p-5 sm:p-6">
            <div className="mb-4">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {yearly.year} Month-by-Month Financial Comparison
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Full calendar year household spending vs monthly budget cap (use arrows above to compare {yearly.year - 1} vs {yearly.year})
              </p>
            </div>
            <YearlyBarChart
              months={yearly.months}
              monthlyBudget={yearly.monthlyBudget}
              currency={currency}
            />
          </div>

          {/* Complete Month-by-Month Summary Table */}
          <div className="luxury-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {yearly.year} Complete Monthly Ledger Summary
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any month to jump directly into its detailed breakdown
                </p>
              </div>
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
                            : `${m.variance >= 0 ? '+' : ''}${formatCurrency(m.variance, currency)}`}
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

      {/* 6. ALL-TIME EXECUTIVE FOOTER STRIP */}
      <div className="luxury-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-slate-900 dark:text-white">
              Complete Archive Summary ({allTime.count} total records)
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Date span: {allTime.earliestDate ? formatDisplayDate(allTime.earliestDate) : '—'} to{' '}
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
