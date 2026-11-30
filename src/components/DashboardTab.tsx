'use client';

import React, { useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Wallet,
  Repeat,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_META,
  formatCurrency,
  formatDisplayDate,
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

  const currency = family.currency;
  const { daily, weekly, monthly, yearly } = summary;

  function shiftWeek(deltaDays: number) {
    const d = new Date(`${selectedWeekDate}T12:00:00`);
    d.setDate(d.getDate() + deltaDays);
    onChangeWeekDate(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`
    );
  }

  function canEdit(exp: ExpenseWithUser) {
    return (
      exp.user_id === currentUser.user_id ||
      exp.created_by === currentUser.user_id ||
      currentUser.role === 'Admin'
    );
  }

  const budgetBarColor =
    monthly.status === 'over_budget'
      ? 'bg-rose-500'
      : monthly.status === 'warning'
        ? 'bg-amber-500'
        : 'bg-teal-500';

  const weekDiff = weekly.total - weekly.previousWeekTotal;

  return (
    <div className="space-y-6">
      {/* Top Hero: Monthly Budget Progress */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/70 px-2.5 py-1 rounded-full">
                {family.family_name}
              </span>
              <span className="text-xs text-slate-400">
                Month: {monthly.month} • {currency}
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2.5 flex-wrap">
              <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {formatCurrency(monthly.total, currency)}
              </span>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                of {formatCurrency(monthly.budget, currency)} monthly budget
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {monthly.status === 'over_budget' ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold">
                <AlertTriangle className="w-4 h-4" />
                Over by {formatCurrency(Math.abs(monthly.remaining), currency)}
              </div>
            ) : monthly.status === 'warning' ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold">
                <AlertTriangle className="w-4 h-4" />
                {formatCurrency(monthly.remaining, currency)} left ({monthly.percentUsed.toFixed(0)}%)
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4" />
                {formatCurrency(monthly.remaining, currency)} remaining
              </div>
            )}
          </div>
        </div>

        <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${budgetBarColor}`}
            style={{ width: `${Math.min(100, monthly.percentUsed)}%` }}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            <strong className="text-slate-700 dark:text-slate-200 tabular-nums">
              {monthly.percentUsed.toFixed(1)}%
            </strong>{' '}
            of household budget used • {monthly.count} transactions this month
          </span>
          <span className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-400 font-medium">
            <Repeat className="w-3.5 h-3.5" />
            {summary.recurringCount} recurring bills (
            {formatCurrency(summary.recurringMonthlyTotal, currency)}/mo)
          </span>
        </div>
      </div>

      {/* 4 Live Period KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            key: 'daily' as PeriodTab,
            label: 'Daily Spend',
            sub: formatDisplayDate(daily.date),
            value: formatCurrency(daily.total, currency),
            meta: `${daily.count} ${daily.count === 1 ? 'item' : 'items'}`,
          },
          {
            key: 'weekly' as PeriodTab,
            label: 'Weekly (Mon–Sun)',
            sub: `${weekly.start.slice(5)} to ${weekly.end.slice(5)}`,
            value: formatCurrency(weekly.total, currency),
            meta: `${weekly.count} items`,
          },
          {
            key: 'monthly' as PeriodTab,
            label: 'Monthly Total',
            sub: monthly.month,
            value: formatCurrency(monthly.total, currency),
            meta: `${monthly.percentUsed.toFixed(0)}% of budget`,
          },
          {
            key: 'yearly' as PeriodTab,
            label: `Yearly (${yearly.year})`,
            sub: `Avg ${formatCurrency(yearly.monthlyAverage, currency)}/mo`,
            value: formatCurrency(yearly.total, currency),
            meta: `${yearly.count} total entries`,
          },
        ].map((card) => {
          const active = period === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setPeriod(card.key)}
              className={`text-left p-4 rounded-2xl border transition ${active
                  ? 'bg-teal-700 dark:bg-teal-600 text-white border-teal-700 dark:border-teal-500 shadow-lg shadow-teal-700/20'
                  : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-slate-200/80 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-700 shadow-sm'
                }`}
            >
              <div
                className={`text-xs font-semibold ${active ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
              >
                {card.label}
              </div>
              <div className="mt-1.5 text-lg sm:text-xl font-extrabold tabular-nums truncate">
                {card.value}
              </div>
              <div
                className={`mt-1 text-[11px] truncate ${active ? 'text-teal-100/90' : 'text-slate-400'
                  }`}
              >
                {card.sub} • {card.meta}
              </div>
            </button>
          );
        })}
      </div>

      {/* Period Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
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
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${period === t.id
                  ? 'bg-slate-900 dark:bg-teal-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Dynamic Period Picker */}
        <div className="flex items-center gap-2">
          {period === 'daily' && (
            <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5">
              <CalendarDays className="w-4 h-4 text-slate-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => onChangeDate(e.target.value)}
                className="text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none bg-transparent"
              />
            </div>
          )}

          {period === 'weekly' && (
            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
              <button
                type="button"
                onClick={() => shiftWeek(-7)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Previous Week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {formatDisplayDate(weekly.start)} – {formatDisplayDate(weekly.end)}
              </span>
              <button
                type="button"
                onClick={() => shiftWeek(7)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Next Week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {period === 'monthly' && (
            <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5">
              <CalendarDays className="w-4 h-4 text-slate-400" />
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => onChangeMonth(e.target.value)}
                className="text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none bg-transparent"
              />
            </div>
          )}

          {period === 'yearly' && (
            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
              <button
                type="button"
                onClick={() => onChangeYear(selectedYear - 1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-xs font-bold text-slate-800 dark:text-white tabular-nums">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => onChangeYear(selectedYear + 1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* DAILY VIEW */}
      {period === 'daily' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Purchases on {formatDisplayDate(daily.date)}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily household total:{' '}
                <strong className="text-teal-700 dark:text-teal-400 tabular-nums">
                  {formatCurrency(daily.total, currency)}
                </strong>{' '}
                across {daily.count} {daily.count === 1 ? 'item' : 'items'}
              </p>
            </div>
            <button
              type="button"
              onClick={onQuickAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              Add Today&apos;s Expense
            </button>
          </div>

          {daily.items.length === 0 ? (
            <div className="py-12 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
              <Wallet className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                No expenses recorded for {formatDisplayDate(daily.date)}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Tap &ldquo;Add Expense&rdquo; to log a purchase in seconds.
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
                        className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: exp.paid_by_color }}
                        title={`Paid by ${exp.paid_by_name}`}
                      >
                        {exp.paid_by_name.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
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
      )}

      {/* WEEKLY VIEW (MON-SUN) */}
      {period === 'weekly' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Monday to Sunday Spending
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Total this week:{' '}
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(weekly.total, currency)}
                  </strong>
                </p>
              </div>
              <div
                className={`text-xs font-semibold px-2.5 py-1 rounded-full tabular-nums ${weekDiff <= 0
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

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
              Week&apos;s Transactions ({weekly.count})
            </h3>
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
                      <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {exp.item_name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatDisplayDate(exp.expense_date)} • {exp.paid_by_name}
                      </div>
                    </div>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                      {formatCurrency(exp.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MONTHLY VIEW */}
      {period === 'monthly' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Spending by Category
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Automatic breakdown for {monthly.month}
                </p>
              </div>
            </div>
            <CategoryPieChart
              data={monthly.byCategory}
              currency={currency}
              totalLabel={monthly.month}
              totalAmount={monthly.total}
            />
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
            <div className="mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Who Spent How Much?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click a member to filter their expenses
              </p>
            </div>
            <MemberBreakdownList
              members={monthly.byMember}
              currency={currency}
              onSelectMember={onFilterByMember}
            />

            {monthly.byPaymentMethod.length > 0 && (
              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2.5">
                  By Payment Method
                </div>
                <div className="space-y-1.5">
                  {monthly.byPaymentMethod.map((pm) => (
                    <div
                      key={pm.method}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="text-slate-500 dark:text-slate-400">{pm.method}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                        {formatCurrency(pm.total, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* YEARLY VIEW */}
      {period === 'yearly' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Total {yearly.year} Spend
              </div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {formatCurrency(yearly.total, currency)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {yearly.count} logged household expenses
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Monthly Average
              </div>
              <div className="text-2xl font-extrabold text-teal-700 dark:text-teal-400 mt-1 tabular-nums">
                {formatCurrency(yearly.monthlyAverage, currency)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Budget target: {formatCurrency(yearly.monthlyBudget, currency)}/mo
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Highest Spending Month
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {yearly.highestMonth
                  ? `${yearly.highestMonth.month} (${formatCurrency(
                    yearly.highestMonth.total,
                    currency
                  )})`
                  : '—'}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-teal-500" />
                Red bars indicate over-budget months
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
            <div className="mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {yearly.year} Month-by-Month Financial Comparison
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Full calendar year household spending vs monthly budget limit
              </p>
            </div>
            <YearlyBarChart
              months={yearly.months}
              monthlyBudget={yearly.monthlyBudget}
              currency={currency}
            />
          </div>
        </div>
      )}
    </div>
  );
}
