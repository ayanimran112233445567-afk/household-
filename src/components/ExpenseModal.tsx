'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Repeat,
  Calendar,
  User,
  CreditCard,
  Check,
  ShoppingBasket,
  Zap,
  Utensils,
  Car,
  HeartPulse,
  ShoppingBag,
  GraduationCap,
  MoreHorizontal,
} from 'lucide-react';
import {
  CATEGORY_META,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  getCurrencySymbol,
  getTodayISO,
  type ExpenseCategory,
  type PaymentMethod,
} from '@/lib/constants';
import type { ExpenseWithUser, UserRecord } from '@/lib/types';

interface ExpenseModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  currentUser: UserRecord;
  members: UserRecord[];
  currency: string;
  defaultDate?: string;
  editingExpense?: ExpenseWithUser | null;
}

const CATEGORY_ICONS: Record<ExpenseCategory, React.ReactNode> = {
  Groceries: <ShoppingBasket className="w-4 h-4" />,
  'Utilities/Bills': <Zap className="w-4 h-4" />,
  'Food & Dining': <Utensils className="w-4 h-4" />,
  'Transport/Fuel': <Car className="w-4 h-4" />,
  Healthcare: <HeartPulse className="w-4 h-4" />,
  Shopping: <ShoppingBag className="w-4 h-4" />,
  Education: <GraduationCap className="w-4 h-4" />,
  Other: <MoreHorizontal className="w-4 h-4" />,
};

export default function ExpenseModal({
  open,
  onClose,
  onSaved,
  currentUser,
  members,
  currency,
  defaultDate,
  editingExpense,
}: ExpenseModalProps) {
  const [amount, setAmount] = useState('');
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Groceries');
  const [expenseDate, setExpenseDate] = useState(getTodayISO());
  const [paidBy, setPaidBy] = useState(currentUser.user_id);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [isRecurring, setIsRecurring] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingExpense) {
      setAmount(String(editingExpense.amount));
      setItemName(editingExpense.item_name);
      setCategory(editingExpense.category);
      setExpenseDate(editingExpense.expense_date);
      setPaidBy(editingExpense.user_id);
      setPaymentMethod(editingExpense.payment_method);
      setIsRecurring(editingExpense.is_recurring === 1);
    } else {
      setAmount('');
      setItemName('');
      setCategory('Groceries');
      setExpenseDate(defaultDate || getTodayISO());
      setPaidBy(currentUser.user_id);
      setPaymentMethod('Cash');
      setIsRecurring(false);
    }
  }, [open, editingExpense, currentUser.user_id, defaultDate]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Please enter an amount greater than 0.');
      return;
    }
    if (!itemName.trim()) {
      setError('Please add a short item name or note.');
      return;
    }

    setSubmitting(true);
    try {
      const url = editingExpense
        ? `/api/expenses/${editingExpense.expense_id}`
        : '/api/expenses';
      const method = editingExpense ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: numAmount,
          item_name: itemName.trim(),
          category,
          expense_date: expenseDate,
          user_id: paidBy,
          payment_method: paymentMethod,
          is_recurring: isRecurring,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save expense.');
        return;
      }
      onSaved(editingExpense ? 'Expense updated!' : 'Expense logged!');
      onClose();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
      <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-100 dark:border-slate-800 px-5 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {editingExpense ? 'Edit Expense' : 'Quick Add Expense'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {editingExpense
                ? 'Update details and recalculate household totals'
                : 'Log a purchase in under 10 seconds'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}

          {/* 1. Prominent Amount Input */}
          <div className="bg-slate-50 dark:bg-slate-800/80 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-500/20 transition">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Amount ({currency})
            </label>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-slate-400 dark:text-slate-500 shrink-0">
                {getCurrencySymbol(currency)}
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                autoFocus
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full bg-transparent text-3xl font-extrabold text-slate-900 dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-600 outline-none tabular-nums"
              />
            </div>
          </div>

          {/* 2. Note / Item Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Item Name / Short Note
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Fresh milk & roti, WAPDA electricity bill, Petrol"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 outline-none text-sm"
            />
          </div>

          {/* 3. Category Pills */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Category
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {EXPENSE_CATEGORIES.map((cat) => {
                const active = category === cat;
                const meta = CATEGORY_META[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition ${
                      active
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/70 text-teal-900 dark:text-teal-200 ring-1 ring-teal-600'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800'
                    }`}
                  >
                    <span style={{ color: active ? '#14b8a6' : meta.color }}>
                      {CATEGORY_ICONS[cat]}
                    </span>
                    <span className="truncate">{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Date, Paid By, Payment Method (Smart Defaults) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                Date
              </label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-sm"
              />
            </div>

            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                Paid By
              </label>
              <select
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-sm"
              >
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.name}
                    {m.user_id === currentUser.user_id ? ' (You)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                Payment
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-sm"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 5. Recurring Monthly Expense Toggle */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
                <Repeat className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Recurring Monthly Expense
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Auto-log every month (e.g., rent, internet, tuition fees)
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isRecurring}
              onClick={() => setIsRecurring((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                isRecurring ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  isRecurring ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-[2] py-3 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition shadow-md shadow-teal-700/20"
            >
              <Check className="w-4 h-4" />
              {submitting
                ? 'Saving...'
                : editingExpense
                ? 'Save Changes'
                : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
