'use client';

import React, { useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Repeat,
  Calendar,
  Pencil,
} from 'lucide-react';
import { formatCurrency, formatDisplayDate } from '@/lib/constants';
import type {
  AnalyticsSummary,
  ExpenseWithUser,
  FamilyRecord,
} from '@/lib/types';
import {
  CategoryPieChart,
  MemberBreakdownList,
  YearlyBarChart,
} from './ChartsPanel';

interface ReportsExportTabProps {
  summary: AnalyticsSummary;
  allExpenses: ExpenseWithUser[];
  family: FamilyRecord;
  selectedMonth: string;
  selectedYear: number;
  onChangeMonth: (m: string) => void;
  onChangeYear: (y: number) => void;
  onEditExpense: (expense: ExpenseWithUser) => void;
}

export default function ReportsExportTab({
  summary,
  allExpenses,
  family,
  selectedMonth,
  selectedYear,
  onChangeMonth,
  onChangeYear,
  onEditExpense,
}: ReportsExportTabProps) {
  const [exportScope, setExportScope] = useState<'monthly' | 'yearly'>('monthly');
  const currency = family.currency;

  const recurringTemplates = allExpenses.filter(
    (e) => e.is_recurring === 1 && !e.recurring_parent_id
  );

  function getDownloadUrl(format: 'csv' | 'xls') {
    const params = new URLSearchParams();
    params.set('scope', exportScope);
    params.set('format', format);
    if (exportScope === 'monthly') {
      params.set('month', selectedMonth);
    } else {
      params.set('year', String(selectedYear));
    }
    return `/api/export?${params.toString()}`;
  }

  return (
    <div className="space-y-6">
      {/* One-Click Export & Backup Panel */}
      <div className="luxury-hero border border-teal-800/40 text-white rounded-3xl p-6 sm:p-7 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gold-300 bg-gold-400/15 border border-gold-400/30 px-3 py-1 rounded-full">
              <Download className="w-3.5 h-3.5" />
              Export & Offline Backup Vault
            </span>
            <h2 className="text-xl font-extrabold mt-2">
              Download Household Financial Datasets
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-xl">
              Export any selected month or full calendar year ({currency}) into formatted CSV
              or Microsoft Excel (.xls) spreadsheets for long-term family archiving.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="inline-flex p-1 bg-white/10 rounded-xl">
              <button
                type="button"
                onClick={() => setExportScope('monthly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  exportScope === 'monthly'
                    ? 'bg-teal-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Monthly ({selectedMonth})
              </button>
              <button
                type="button"
                onClick={() => setExportScope('yearly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  exportScope === 'yearly'
                    ? 'bg-teal-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Yearly ({selectedYear})
              </button>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={getDownloadUrl('csv')}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs transition"
              >
                <FileText className="w-4 h-4" />
                Export CSV
              </a>
              <a
                href={getDownloadUrl('xls')}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs transition"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                Export Excel
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Period Selectors */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Household Analytical Reports
        </h3>
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onChangeMonth(e.target.value)}
              className="text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none bg-transparent"
            />
          </div>
          <select
            value={selectedYear}
            onChange={(e) => onChangeYear(Number(e.target.value))}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none"
          >
            {[selectedYear - 2, selectedYear - 1, selectedYear, selectedYear + 1].map(
              (yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              )
            )}
          </select>
        </div>
      </div>

      {/* Yearly Comparison Chart */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
        <div className="mb-4">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            {selectedYear} Monthly Spending vs Budget Limit
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Annual total: {formatCurrency(summary.yearly.total, currency)} • Monthly avg:{' '}
            {formatCurrency(summary.yearly.monthlyAverage, currency)}
          </p>
        </div>
        <YearlyBarChart
          months={summary.yearly.months}
          monthlyBudget={summary.yearly.monthlyBudget}
          currency={currency}
        />
      </div>

      {/* Category & Member Breakdowns Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
            {selectedYear} Annual Category Share
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Where your family&apos;s money went across the full year
          </p>
          <CategoryPieChart
            data={summary.yearly.byCategory}
            currency={currency}
            totalLabel={String(selectedYear)}
            totalAmount={summary.yearly.total}
          />
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
            {selectedMonth} Member Contributions
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Household member breakdown for the selected month
          </p>
          <MemberBreakdownList
            members={summary.monthly.byMember}
            currency={currency}
          />
        </div>
      </div>

      {/* Recurring Monthly Bills Section */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <Repeat className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Automated Recurring Monthly Expenses
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fixed bills automatically logged each month (
                {formatCurrency(summary.recurringMonthlyTotal, currency)}/month total)
              </p>
            </div>
          </div>
        </div>

        {recurringTemplates.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            No recurring expenses configured yet. Toggle &ldquo;Recurring Monthly Expense&rdquo; when
            adding rent, Wi-Fi, or tuition bills.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recurringTemplates.map((tpl) => (
              <div
                key={tpl.expense_id}
                className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                    {tpl.item_name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {tpl.category} • Since {formatDisplayDate(tpl.expense_date)}
                  </div>
                  <div className="text-xs font-extrabold text-teal-700 dark:text-teal-400 mt-1 tabular-nums">
                    {formatCurrency(tpl.amount, currency)} / mo
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onEditExpense(tpl)}
                  className="p-2 rounded-xl text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950 shrink-0"
                  title="Edit recurring bill"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
