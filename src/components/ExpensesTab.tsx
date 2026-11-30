'use client';

import React from 'react';
import {
  Search,
  Filter,
  RotateCcw,
  Pencil,
  Trash2,
  Repeat,
  Download,
  Lock,
  Plus,
} from 'lucide-react';
import {
  CATEGORY_META,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  formatCurrency,
  formatDisplayDate,
  getTodayISO,
  getWeekBoundsMondayToSunday,
} from '@/lib/constants';
import type { ExpenseWithUser, FamilyRecord, UserRecord } from '@/lib/types';

export interface ExpenseFilters {
  memberId: string;
  category: string;
  paymentMethod: string;
  startDate: string;
  endDate: string;
  search: string;
  recurringOnly: boolean;
}

interface ExpensesTabProps {
  expenses: ExpenseWithUser[];
  filteredTotal: number;
  family: FamilyRecord;
  members: UserRecord[];
  currentUser: UserRecord;
  filters: ExpenseFilters;
  onChangeFilters: (next: ExpenseFilters) => void;
  onResetFilters: () => void;
  onQuickAdd: () => void;
  onEditExpense: (expense: ExpenseWithUser) => void;
  onDeleteExpense: (expense: ExpenseWithUser) => void;
}

export default function ExpensesTab({
  expenses,
  filteredTotal,
  family,
  members,
  currentUser,
  filters,
  onChangeFilters,
  onResetFilters,
  onQuickAdd,
  onEditExpense,
  onDeleteExpense,
}: ExpensesTabProps) {
  const currency = family.currency;

  const hasActiveFilter = Boolean(
    filters.memberId ||
      filters.category ||
      filters.paymentMethod ||
      filters.startDate ||
      filters.endDate ||
      filters.search ||
      filters.recurringOnly
  );

  function applyPreset(
    preset:
      | 'today'
      | 'week'
      | 'last30'
      | 'month'
      | 'lastMonth'
      | 'year'
      | 'lastYear'
      | 'all'
  ) {
    const today = getTodayISO();
    const y = Number(today.slice(0, 4));
    const m = Number(today.slice(5, 7));

    if (preset === 'today') {
      onChangeFilters({ ...filters, startDate: today, endDate: today });
    } else if (preset === 'week') {
      const wb = getWeekBoundsMondayToSunday(today);
      onChangeFilters({ ...filters, startDate: wb.start, endDate: wb.end });
    } else if (preset === 'last30') {
      const d = new Date(`${today}T12:00:00`);
      d.setDate(d.getDate() - 29);
      const start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      onChangeFilters({ ...filters, startDate: start, endDate: today });
    } else if (preset === 'month') {
      const lastDay = new Date(y, m, 0).getDate();
      onChangeFilters({
        ...filters,
        startDate: `${today.slice(0, 7)}-01`,
        endDate: `${today.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`,
      });
    } else if (preset === 'lastMonth') {
      const prev = new Date(y, m - 2, 1);
      const py = prev.getFullYear();
      const pm = prev.getMonth() + 1;
      const lastDay = new Date(py, pm, 0).getDate();
      const key = `${py}-${String(pm).padStart(2, '0')}`;
      onChangeFilters({
        ...filters,
        startDate: `${key}-01`,
        endDate: `${key}-${String(lastDay).padStart(2, '0')}`,
      });
    } else if (preset === 'year') {
      onChangeFilters({
        ...filters,
        startDate: `${y}-01-01`,
        endDate: `${y}-12-31`,
      });
    } else if (preset === 'lastYear') {
      onChangeFilters({
        ...filters,
        startDate: `${y - 1}-01-01`,
        endDate: `${y - 1}-12-31`,
      });
    } else {
      onChangeFilters({ ...filters, startDate: '', endDate: '' });
    }
  }

  function buildExportUrl(format: 'csv' | 'xls') {
    const params = new URLSearchParams();
    params.set('scope', 'custom');
    params.set('format', format);
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.memberId) params.set('memberId', filters.memberId);
    if (filters.category) params.set('category', filters.category);
    return `/api/export?${params.toString()}`;
  }

  function canModify(exp: ExpenseWithUser) {
    return (
      exp.user_id === currentUser.user_id ||
      exp.created_by === currentUser.user_id ||
      currentUser.role === 'Admin'
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter Controls Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Filter Shared Expenses
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['today', 'Today'],
                ['week', 'This Week'],
                ['last30', 'Last 30 Days'],
                ['month', 'This Month'],
                ['lastMonth', 'Last Month'],
                ['year', 'This Year'],
                ['lastYear', 'Last Year'],
                ['all', 'All Time'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950 hover:text-teal-800 dark:hover:text-teal-300 text-slate-600 dark:text-slate-300 transition"
              >
                {label}
              </button>
            ))}
            {hasActiveFilter && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition"
              >
                <RotateCcw className="w-3 h-3" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {/* Search */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) =>
                onChangeFilters({ ...filters, search: e.target.value })
              }
              placeholder="Search item, category, or member..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-xs"
            />
          </div>

          {/* Family Member Filter */}
          <select
            value={filters.memberId}
            onChange={(e) =>
              onChangeFilters({ ...filters, memberId: e.target.value })
            }
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-xs"
            aria-label="Filter by Family Member"
          >
            <option value="">All Members</option>
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.name}
              </option>
            ))}
          </select>

          {/* Category Filter */}
          <select
            value={filters.category}
            onChange={(e) =>
              onChangeFilters({ ...filters, category: e.target.value })
            }
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-xs"
            aria-label="Filter by Category"
          >
            <option value="">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {/* Start Date */}
          <input
            type="date"
            value={filters.startDate}
            onChange={(e) =>
              onChangeFilters({ ...filters, startDate: e.target.value })
            }
            title="Start Date"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-xs"
          />

          {/* End Date */}
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) =>
              onChangeFilters({ ...filters, endDate: e.target.value })
            }
            title="End Date"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-xs"
          />
        </div>

        {/* Bottom Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={filters.paymentMethod}
              onChange={(e) =>
                onChangeFilters({ ...filters, paymentMethod: e.target.value })
              }
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs outline-none"
            >
              <option value="">All Payment Methods</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.recurringOnly}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    recurringOnly: e.target.checked,
                  })
                }
                className="rounded border-slate-300 dark:border-slate-600 text-teal-600 focus:ring-teal-500"
              />
              Recurring bills only
            </label>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={buildExportUrl('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </a>
            <a
              href={buildExportUrl('xls')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Excel
            </a>
          </div>
        </div>
      </div>

      {/* Filtered Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Showing <strong className="text-slate-900 dark:text-white">{expenses.length}</strong>{' '}
          {expenses.length === 1 ? 'record' : 'records'} • Filtered Total:{' '}
          <strong className="text-teal-700 dark:text-teal-400 text-sm tabular-nums">
            {formatCurrency(filteredTotal, currency)}
          </strong>
        </div>
        <button
          type="button"
          onClick={onQuickAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold transition"
        >
          <Plus className="w-4 h-4" />
          Log Expense
        </button>
      </div>

      {/* Responsive Expenses Table (Desktop) & Cards (Mobile) */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        {expenses.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              No matching expenses found
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Try clearing your filters or log a new household expense.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-4">Item / Note</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Paid By</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {expenses.map((exp) => {
                    const meta = CATEGORY_META[exp.category] || CATEGORY_META.Other;
                    const editable = canModify(exp);
                    return (
                      <tr
                        key={exp.expense_id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition"
                      >
                        <td className="py-3.5 px-5 whitespace-nowrap text-slate-600 dark:text-slate-400 tabular-nums">
                          {formatDisplayDate(exp.expense_date)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {exp.item_name}
                            </span>
                            {exp.is_recurring === 1 && (
                              <span
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 text-[10px] font-bold"
                                title="Recurring Monthly Expense"
                              >
                                <Repeat className="w-2.5 h-2.5" />
                                Monthly
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${meta.bg} ${meta.text}`}
                          >
                            {exp.category}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                              style={{ backgroundColor: exp.paid_by_color }}
                            >
                              {exp.paid_by_name.slice(0, 1).toUpperCase()}
                            </span>
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {exp.paid_by_name}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                          {exp.payment_method}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right font-extrabold text-slate-900 dark:text-white tabular-nums text-sm">
                          {formatCurrency(exp.amount, currency)}
                        </td>
                        <td className="py-3.5 px-5 whitespace-nowrap text-right">
                          {editable ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditExpense(exp)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950 transition"
                                title="Edit expense"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteExpense(exp)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950 transition"
                                title="Delete expense"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] text-slate-400"
                              title="Only the member who logged this entry (or Family Admin) can edit it"
                            >
                              <Lock className="w-3 h-3" />
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {expenses.map((exp) => {
                const meta = CATEGORY_META[exp.category] || CATEGORY_META.Other;
                const editable = canModify(exp);
                return (
                  <div key={exp.expense_id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-sm text-slate-900 dark:text-white">
                            {exp.item_name}
                          </span>
                          {exp.is_recurring === 1 && (
                            <Repeat className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {formatDisplayDate(exp.expense_date)} • {exp.paid_by_name} •{' '}
                          {exp.payment_method}
                        </div>
                      </div>
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white tabular-nums shrink-0">
                        {formatCurrency(exp.amount, currency)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${meta.bg} ${meta.text}`}
                      >
                        {exp.category}
                      </span>

                      {editable ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onEditExpense(exp)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300 px-2 py-1 rounded-lg bg-teal-50 dark:bg-teal-950"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteExpense(exp)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-300 px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          Member entry
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
