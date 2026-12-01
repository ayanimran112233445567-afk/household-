'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  PiggyBank,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
  CalendarClock,
  Target,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  formatCurrency,
  getTodayISO,
  type ExpenseCategory,
  type PaymentMethod,
} from '@/lib/constants';
import type {
  BillReminderRecord,
  CategoryBudgetStatus,
  SavingsGoalRecord,
} from '@/lib/types';

interface BudgetBillsGoalsPanelProps {
  currency: string;
  activeMonth: string;
  categoryBudgets: CategoryBudgetStatus[];
  bills: BillReminderRecord[];
  savingsGoals: SavingsGoalRecord[];
  onRefresh: (toastMessage: string) => void;
}

export default function BudgetBillsGoalsPanel({
  currency,
  activeMonth,
  categoryBudgets,
  bills,
  savingsGoals,
  onRefresh,
}: BudgetBillsGoalsPanelProps) {
  const currentMonthKey = getTodayISO().slice(0, 7);

  // Category Limits Editing State
  const [editingLimits, setEditingLimits] = useState(false);
  const [draftLimits, setDraftLimits] = useState<Record<string, string>>({});
  const [savingLimits, setSavingLimits] = useState(false);

  // New Bill Reminder State
  const [showAddBill, setShowAddBill] = useState(false);
  const [billTitle, setBillTitle] = useState('');
  const [billCategory, setBillCategory] = useState<ExpenseCategory>('Utility Bills');
  const [billAmount, setBillAmount] = useState('');
  const [billMethod, setBillMethod] = useState<PaymentMethod>('JazzCash/EasyPaisa');
  const [billDueDay, setBillDueDay] = useState('10');
  const [busyBillId, setBusyBillId] = useState<string | null>(null);

  // New Savings Goal & Quick Contribution State
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('0');
  const [goalDate, setGoalDate] = useState('');
  const [contributingGoalId, setContributingGoalId] = useState<string | null>(null);
  const [contributionAmount, setContributionAmount] = useState('');

  function openEditLimits() {
    const map: Record<string, string> = {};
    for (const cb of categoryBudgets) {
      map[cb.category] = String(cb.limit);
    }
    setDraftLimits(map);
    setEditingLimits(true);
  }

  async function handleSaveLimits(e: React.FormEvent) {
    e.preventDefault();
    setSavingLimits(true);
    try {
      const numericLimits: Record<string, number> = {};
      for (const cat of EXPENSE_CATEGORIES) {
        numericLimits[cat] = Math.max(0, Number(draftLimits[cat] || 0));
      }
      const res = await fetch('/api/budgets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limits: numericLimits }),
      });
      if (res.ok) {
        setEditingLimits(false);
        onRefresh('Category monthly budget limits updated!');
      }
    } finally {
      setSavingLimits(false);
    }
  }

  async function handleAddBill(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/bills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: billTitle,
        category: billCategory,
        amount: Number(billAmount),
        payment_method: billMethod,
        due_day: Number(billDueDay),
      }),
    });
    if (res.ok) {
      setBillTitle('');
      setBillAmount('');
      setShowAddBill(false);
      onRefresh('Upcoming bill reminder added!');
    }
  }

  async function handleMarkBillPaid(bill: BillReminderRecord) {
    setBusyBillId(bill.bill_id);
    try {
      const res = await fetch('/api/bills', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bill_id: bill.bill_id, action: 'pay' }),
      });
      if (res.ok) {
        onRefresh(`Marked "${bill.title}" as paid & logged expense (${formatCurrency(bill.amount, currency)})!`);
      }
    } finally {
      setBusyBillId(null);
    }
  }

  async function handleDeleteBill(billId: string) {
    const res = await fetch(`/api/bills?bill_id=${encodeURIComponent(billId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      onRefresh('Bill reminder removed.');
    }
  }

  async function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/savings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: goalTitle,
        target_amount: Number(goalTarget),
        current_amount: Number(goalCurrent || 0),
        target_date: goalDate || null,
      }),
    });
    if (res.ok) {
      setGoalTitle('');
      setGoalTarget('');
      setGoalCurrent('0');
      setGoalDate('');
      setShowAddGoal(false);
      onRefresh('Family savings goal created!');
    }
  }

  async function handleContributeGoal(goalId: string) {
    const add = Number(contributionAmount);
    if (!Number.isFinite(add) || add <= 0) return;
    const res = await fetch('/api/savings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal_id: goalId, add_amount: add }),
    });
    if (res.ok) {
      setContributingGoalId(null);
      setContributionAmount('');
      onRefresh(`Added ${formatCurrency(add, currency)} to savings goal!`);
    }
  }

  async function handleDeleteGoal(goalId: string) {
    const res = await fetch(`/api/savings?goal_id=${encodeURIComponent(goalId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      onRefresh('Savings goal removed.');
    }
  }

  const exceededCount = categoryBudgets.filter((b) => b.status === 'exceeded').length;
  const unpaidBillsCount = bills.filter((b) => b.last_paid_month !== currentMonthKey).length;

  return (
    <div className="space-y-6">
      {/* 1. CATEGORY-WISE MONTHLY BUDGET LIMITS */}
      <div className="luxury-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <SlidersHorizontal className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Monthly Budget Limits by Category ({activeMonth})
              </h3>
              {exceededCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[11px] font-extrabold border border-rose-200 dark:border-rose-800">
                  <AlertTriangle className="w-3 h-3" />
                  {exceededCount} Over Limit
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Track individual spending caps per household category — turns yellow at 75% and red with an alert badge if exceeded.
            </p>
          </div>

          {!editingLimits ? (
            <button
              type="button"
              onClick={openEditLimits}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
            >
              Edit Category Limits
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setEditingLimits(false)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              Cancel
            </button>
          )}
        </div>

        {editingLimits ? (
          <form onSubmit={handleSaveLimits} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {EXPENSE_CATEGORIES.map((cat) => (
                <div
                  key={cat}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"
                >
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1.5 truncate">
                    {cat}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={draftLimits[cat] ?? '0'}
                    onChange={(e) =>
                      setDraftLimits((prev) => ({ ...prev, [cat]: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-bold tabular-nums outline-none focus:border-teal-600"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingLimits}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold shadow-sm transition"
              >
                <Save className="w-4 h-4" />
                {savingLimits ? 'Saving Limits...' : 'Save Monthly Category Limits'}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {categoryBudgets.map((cb) => {
              const barColor =
                cb.status === 'exceeded' || cb.percentUsed >= 90
                  ? 'bg-rose-500'
                  : cb.percentUsed >= 75
                  ? 'bg-amber-400'
                  : 'bg-teal-500';
              return (
                <div
                  key={cb.category}
                  className={`p-4 rounded-2xl border transition ${
                    cb.status === 'exceeded'
                      ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/80'
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                      {cb.category}
                    </span>
                    {cb.status === 'exceeded' ? (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        Over!
                      </span>
                    ) : cb.percentUsed >= 75 ? (
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-extrabold">
                        {cb.percentUsed.toFixed(0)}%
                      </span>
                    ) : (
                      <span className="shrink-0 text-[11px] font-bold text-slate-400 tabular-nums">
                        {cb.percentUsed.toFixed(0)}%
                      </span>
                    )}
                  </div>

                  <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(cb.spent, currency)}
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {' '}
                      / {formatCurrency(cb.limit, currency)}
                    </span>
                  </div>

                  <div className="mt-2 h-2 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${Math.min(100, cb.percentUsed)}%` }}
                    />
                  </div>

                  <div
                    className={`mt-1.5 text-[10px] font-semibold tabular-nums ${
                      cb.status === 'exceeded'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {cb.status === 'exceeded'
                      ? `Exceeded by ${formatCurrency(Math.abs(cb.remaining), currency)}`
                      : `${formatCurrency(cb.remaining, currency)} left in limit`}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. UPCOMING BILLS REMINDERS + FAMILY SAVINGS GOALS (SIDE-BY-SIDE) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* UPCOMING BILLS */}
        <div className="luxury-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-gold-500" />
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Upcoming Monthly Bills
                  </h3>
                  {unpaidBillsCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-extrabold">
                      {unpaidBillsCount} Due
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Click &ldquo;Mark as Paid&rdquo; to automatically log the bill as an expense
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddBill((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 text-xs font-bold hover:bg-teal-100 dark:hover:bg-teal-900/60 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Bill
              </button>
            </div>

            {showAddBill && (
              <form
                onSubmit={handleAddBill}
                className="mb-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={billTitle}
                    onChange={(e) => setBillTitle(e.target.value)}
                    placeholder="Bill Title (e.g., SNGPL Gas Bill)"
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs outline-none"
                  />
                  <input
                    type="number"
                    required
                    min="1"
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    placeholder="Amount (PKR)"
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs tabular-nums outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={billCategory}
                    onChange={(e) => setBillCategory(e.target.value as ExpenseCategory)}
                    className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs outline-none"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={billMethod}
                    onChange={(e) => setBillMethod(e.target.value as PaymentMethod)}
                    className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs outline-none"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    max="28"
                    value={billDueDay}
                    onChange={(e) => setBillDueDay(e.target.value)}
                    placeholder="Due Day (1-28)"
                    title="Day of Month Due (1-28)"
                    className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddBill(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold"
                  >
                    Save Bill Reminder
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {bills.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No bill reminders added yet.
                </p>
              ) : (
                bills.map((bill) => {
                  const isPaid = bill.last_paid_month === currentMonthKey;
                  return (
                    <div
                      key={bill.bill_id}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition ${
                        isPaid
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-200/70 dark:border-emerald-900/50'
                          : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {bill.title}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            <CalendarClock className="w-3 h-3" />
                            Due {bill.due_day}
                            {bill.due_day === 1
                              ? 'st'
                              : bill.due_day === 2
                              ? 'nd'
                              : bill.due_day === 3
                              ? 'rd'
                              : 'th'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {bill.category} • {bill.payment_method} •{' '}
                          <strong className="text-slate-800 dark:text-slate-100 tabular-nums">
                            {formatCurrency(bill.amount, currency)}
                          </strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Paid
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyBillId === bill.bill_id}
                            onClick={() => handleMarkBillPaid(bill)}
                            className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-60 text-white text-[11px] font-bold shadow-sm transition"
                          >
                            {busyBillId === bill.bill_id ? 'Logging...' : 'Mark as Paid'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteBill(bill.bill_id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                          title="Delete reminder"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* FAMILY SAVINGS GOALS TRACKER */}
        <div className="luxury-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <PiggyBank className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Family Savings Goals
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Track Emergency Fund, Home Renovation, and long-term household targets
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddGoal((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                New Goal
              </button>
            </div>

            {showAddGoal && (
              <form
                onSubmit={handleAddGoal}
                className="mb-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5"
              >
                <input
                  type="text"
                  required
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder="Goal Title (e.g., Solar Inverter / Emergency Fund)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs outline-none"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    required
                    min="1"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    placeholder="Target (PKR)"
                    className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs tabular-nums outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    value={goalCurrent}
                    onChange={(e) => setGoalCurrent(e.target.value)}
                    placeholder="Saved So Far"
                    className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs tabular-nums outline-none"
                  />
                  <input
                    type="date"
                    value={goalDate}
                    onChange={(e) => setGoalDate(e.target.value)}
                    title="Target Date (optional)"
                    className="px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddGoal(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    Create Goal
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {savingsGoals.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No family savings goals yet. Click &ldquo;New Goal&rdquo; to start saving!
                </p>
              ) : (
                savingsGoals.map((goal) => {
                  const pct =
                    goal.target_amount > 0
                      ? Math.min(100, (goal.current_amount / goal.target_amount) * 100)
                      : 0;
                  const remaining = Math.max(0, goal.target_amount - goal.current_amount);
                  return (
                    <div
                      key={goal.goal_id}
                      className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Target className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                              {goal.title}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            <strong className="text-emerald-700 dark:text-emerald-400">
                              {formatCurrency(goal.current_amount, currency)}
                            </strong>{' '}
                            of {formatCurrency(goal.target_amount, currency)}
                            {goal.target_date ? ` • Target ${goal.target_date}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {pct.toFixed(0)}%
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setContributingGoalId(
                                contributingGoalId === goal.goal_id ? null : goal.goal_id
                              );
                              setContributionAmount('10000');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold transition"
                          >
                            + Add
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGoal(goal.goal_id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600"
                            title="Delete goal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-gold-400 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                        <span>
                          {remaining === 0
                            ? 'Goal Achieved!'
                            : `${formatCurrency(remaining, currency)} left to reach goal`}
                        </span>
                        <span className="font-semibold">{goal.category_tag}</span>
                      </div>

                      {contributingGoalId === goal.goal_id && (
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center gap-2">
                          <input
                            type="number"
                            min="1"
                            value={contributionAmount}
                            onChange={(e) => setContributionAmount(e.target.value)}
                            placeholder="Amount (PKR)"
                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold tabular-nums outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleContributeGoal(goal.goal_id)}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                          >
                            Save Deposit
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
