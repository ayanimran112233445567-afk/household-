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
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';
import {
  ALL_CATEGORIES,
  CATEGORY_META,
  DATE_RANGE_PRESETS,
  PAYMENT_METHODS,
  computeDateRangeFromPreset,
  formatCurrency,
  formatDisplayDate,
  getTodayISO,
  type DateRangePresetKey,
  type TransactionType,
} from '@/lib/constants';
import type { ExpenseWithUser, FamilyRecord, UserRecord } from '@/lib/types';

export interface ExpenseFilters {
  memberId: string;
  category: string;
  paymentMethod: string;
  transactionType: '' | TransactionType;
  startDate: string;
  endDate: string;
  search: string;
  recurringOnly: boolean;
}

interface ExpensesTabProps {
  expenses: ExpenseWithUser[];
  filteredTotal: number;
  filteredIncomeTotal: number;
  family: FamilyRecord;
  members: UserRecord[];
  currentUser: UserRecord;
  filters: ExpenseFilters;
  onChangeFilters: (next: ExpenseFilters) => void;
  onResetFilters: () => void;
  onQuickAdd: (type?: TransactionType) => void;
  onEditExpense: (expense: ExpenseWithUser) => void;
  onDeleteExpense: (expense: ExpenseWithUser) => void;
}

export default function ExpensesTab({
  expenses,
  filteredTotal,
  filteredIncomeTotal,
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
      filters.transactionType ||
      filters.startDate ||
      filters.endDate ||
      filters.search ||
      filters.recurringOnly
  );

  function applyPreset(preset: Exclude<DateRangePresetKey, 'CUSTOM'>) {
    const bounds = computeDateRangeFromPreset(preset, getTodayISO());
    onChangeFilters({
      ...filters,
      startDate: bounds.start,
      endDate: bounds.end,
    });
  }

  function isPresetActive(preset: Exclude<DateRangePresetKey, 'CUSTOM'>): boolean {
    const bounds = computeDateRangeFromPreset(preset, getTodayISO());
    return filters.startDate === bounds.start && filters.endDate === bounds.end;
  }

  function buildExportUrl(format: 'csv' | 'xls') {
    const params = new URLSearchParams();
    params.set('scope', 'custom');
    params.set('format', format);
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.memberId) params.set('memberId', filters.memberId);
    if (filters.category) params.set('category', filters.category);
    if (filters.transactionType) params.set('transactionType', filters.transactionType);
    return `/api/export?${params.toString()}`;
  }

  function canModify(exp: ExpenseWithUser) {
    return (
      exp.user_id === currentUser.user_id ||
      exp.created_by === currentUser.user_id ||
      currentUser.role === 'Admin'
    );
  }

  const netFiltered = filteredIncomeTotal - filteredTotal;

  return (
    <div className="space-y-5">
      {/* Filter Controls Card */}
      <div className="luxury-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Transaction History & Smart Filters
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DATE_RANGE_PRESETS.map((p) => {
              const active = isPresetActive(p.key);
              return (
                <button
                  key={p.key}
                  type="button"
                  title={`${p.fullName} — ${p.explanation}`}
                  onClick={() => applyPreset(p.key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                    active
                      ? 'bg-teal-700 text-white shadow-sm ring-1 ring-gold-400/60'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950 hover:text-teal-800 dark:hover:text-teal-300 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {/* Search */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) =>
                onChangeFilters({ ...filters, search: e.target.value })
              }
              placeholder="Search title, category, or member..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-xs"
            />
          </div>

          {/* Transaction Type Filter (Income / Expense) */}
          <select
            value={filters.transactionType}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                transactionType: e.target.value as '' | TransactionType,
              })
            }
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-xs font-semibold"
            aria-label="Filter by Transaction Type"
          >
            <option value="">All Types</option>
            <option value="expense">Expenses Only</option>
            <option value="income">Income Only</option>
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
            {ALL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {/* Payment Method Filter */}
          <select
            value={filters.paymentMethod}
            onChange={(e) =>
              onChangeFilters({ ...filters, paymentMethod: e.target.value })
            }
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-xs"
            aria-label="Filter by Payment Method"
          >
            <option value="">All Payment Methods</option>
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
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
              value={filters.memberId}
              onChange={(e) =>
                onChangeFilters({ ...filters, memberId: e.target.value })
              }
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs outline-none"
              aria-label="Filter by Family Member"
            >
              <option value="">All Family Members</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.name}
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
              Recurring monthly only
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

      {/* Filtered Summary Bar (Income, Expenses, Net) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>
            <strong className="text-slate-900 dark:text-white">{expenses.length}</strong>{' '}
            {expenses.length === 1 ? 'record' : 'records'}
          </span>
          <span>
            Income:{' '}
            <strong className="text-emerald-700 dark:text-emerald-400 tabular-nums">
              +{formatCurrency(filteredIncomeTotal, currency)}
            </strong>
          </span>
          <span>
            Expenses:{' '}
            <strong className="text-rose-600 dark:text-rose-400 tabular-nums">
              -{formatCurrency(filteredTotal, currency)}
            </strong>
          </span>
          <span>
            Net:{' '}
            <strong className="text-slate-900 dark:text-white tabular-nums">
              {netFiltered >= 0 ? '+' : ''}
              {formatCurrency(netFiltered, currency)}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onQuickAdd('income')}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Income
          </button>
          <button
            type="button"
            onClick={() => onQuickAdd('expense')}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Responsive Transactions Table (Desktop) & Cards (Mobile) */}
      <div className="luxury-card overflow-hidden">
        {expenses.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              No matching transactions found
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Try clearing your filters or log a new expense or income entry.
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
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-4">Title / Description</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {expenses.map((exp) => {
                    const isInc = exp.transaction_type === 'income';
                    const meta = CATEGORY_META[exp.category] || CATEGORY_META.Miscellaneous;
                    const editable = canModify(exp);
                    return (
                      <tr
                        key={exp.expense_id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition"
                      >
                        <td className="py-3.5 px-5 whitespace-nowrap text-slate-600 dark:text-slate-400 tabular-nums">
                          {formatDisplayDate(exp.expense_date)}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {isInc ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold">
                              <ArrowDownLeft className="w-3 h-3" />
                              Income
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[10px] font-extrabold">
                              <ArrowUpRight className="w-3 h-3" />
                              Expense
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {exp.item_name}
                            </span>
                            {exp.is_recurring === 1 && (
                              <span
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 text-[10px] font-bold"
                                title="Recurring Monthly"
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
                        <td
                          className={`py-3.5 px-4 whitespace-nowrap text-right font-extrabold tabular-nums text-sm ${
                            isInc
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {isInc ? '+' : '-'}
                          {formatCurrency(exp.amount, currency)}
                        </td>
                        <td className="py-3.5 px-5 whitespace-nowrap text-right">
                          {editable ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditExpense(exp)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950 transition"
                                title="Edit"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteExpense(exp)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950 transition"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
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
                const isInc = exp.transaction_type === 'income';
                const meta = CATEGORY_META[exp.category] || CATEGORY_META.Miscellaneous;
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
                      <span
                        className={`font-extrabold text-sm tabular-nums shrink-0 ${
                          isInc
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isInc ? '+' : '-'}
                        {formatCurrency(exp.amount, currency)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            isInc
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {isInc ? 'Income' : 'Expense'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${meta.bg} ${meta.text}`}
                        >
                          {exp.category}
                        </span>
                      </div>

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
