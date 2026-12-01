'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Home,
  LayoutDashboard,
  Receipt,
  BarChart3,
  Users,
  Plus,
  LogOut,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import {
  computeDateRangeFromPreset,
  getTodayISO,
  type DateRangePresetKey,
  type TransactionType,
} from '@/lib/constants';
import type {
  AnalyticsSummary,
  AuthSessionPayload,
  BillReminderRecord,
  ExpenseWithUser,
  FamilyRecord,
  SavingsGoalRecord,
  UserRecord,
} from '@/lib/types';
import AuthScreen from './AuthScreen';
import WorkspaceOnboarding from './WorkspaceOnboarding';
import ExpenseModal from './ExpenseModal';
import DashboardTab from './DashboardTab';
import ExpensesTab, { type ExpenseFilters } from './ExpensesTab';
import ReportsExportTab from './ReportsExportTab';
import FamilySettingsTab from './FamilySettingsTab';
import { ThemeToggle } from './ThemeProvider';

type NavTab = 'dashboard' | 'expenses' | 'reports' | 'family';

const DEFAULT_FILTERS: ExpenseFilters = {
  memberId: '',
  category: '',
  paymentMethod: '',
  transactionType: '',
  startDate: '',
  endDate: '',
  search: '',
  recurringOnly: false,
};

export default function HomeExpenseApp({
  initialInviteCode = '',
}: {
  initialInviteCode?: string;
}) {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserRecord | null>(null);
  const [family, setFamily] = useState<FamilyRecord | null>(null);
  const [members, setMembers] = useState<UserRecord[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [expenses, setExpenses] = useState<ExpenseWithUser[]>([]);
  const [allExpensesForReports, setAllExpensesForReports] = useState<ExpenseWithUser[]>([]);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [filteredIncomeTotal, setFilteredIncomeTotal] = useState(0);
  const [bills, setBills] = useState<BillReminderRecord[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoalRecord[]>([]);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Period selectors for analytics (synchronized together!)
  const today = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedWeekDate, setSelectedWeekDate] = useState(today);
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(Number(today.slice(0, 4)));

  // Global financial date range preset (0D, 7D, MTD, 30D, QTD, 90D, 6M, YTD, 1Y, ALL, CUSTOM)
  const initialMtd = computeDateRangeFromPreset('MTD', today);
  const [rangePreset, setRangePreset] = useState<DateRangePresetKey>('MTD');
  const [rangeStart, setRangeStart] = useState(initialMtd.start);
  const [rangeEnd, setRangeEnd] = useState(initialMtd.end);

  function handleSelectRangePreset(preset: Exclude<DateRangePresetKey, 'CUSTOM'>) {
    const bounds = computeDateRangeFromPreset(preset, today);
    setRangePreset(preset);
    setRangeStart(bounds.start);
    setRangeEnd(bounds.end);
    if (preset === '0D') {
      handleSyncDate(today);
    }
  }

  function handleSelectCustomRange(start: string, end: string) {
    setRangePreset('CUSTOM');
    setRangeStart(start);
    setRangeEnd(end);
  }

  function handleSyncDate(nextDate: string) {
    if (!nextDate) return;
    setSelectedDate(nextDate);
    setSelectedWeekDate(nextDate);
    setSelectedMonth(nextDate.slice(0, 7));
    setSelectedYear(Number(nextDate.slice(0, 4)));
  }

  function handleSyncWeekDate(nextWeekDate: string) {
    if (!nextWeekDate) return;
    setSelectedWeekDate(nextWeekDate);
    setSelectedDate(nextWeekDate);
    setSelectedMonth(nextWeekDate.slice(0, 7));
    setSelectedYear(Number(nextWeekDate.slice(0, 4)));
  }

  function handleSyncMonth(nextMonth: string) {
    if (!nextMonth) return;
    setSelectedMonth(nextMonth);
    setSelectedYear(Number(nextMonth.slice(0, 4)));
    if (!selectedDate.startsWith(nextMonth)) {
      const fallbackDate =
        nextMonth === today.slice(0, 7) ? today : `${nextMonth}-15`;
      setSelectedDate(fallbackDate);
      setSelectedWeekDate(fallbackDate);
    }
  }

  function handleSyncYear(nextYear: number) {
    setSelectedYear(nextYear);
    const currentMonthNum = selectedMonth.slice(5, 7) || today.slice(5, 7);
    const syncedMonth = `${nextYear}-${currentMonthNum}`;
    setSelectedMonth(syncedMonth);
    const syncedDate =
      syncedMonth === today.slice(0, 7) ? today : `${syncedMonth}-15`;
    setSelectedDate(syncedDate);
    setSelectedWeekDate(syncedDate);
  }

  // Filters for expenses ledger
  const [filters, setFilters] = useState<ExpenseFilters>(DEFAULT_FILTERS);

  // Quick Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDefaultDate, setModalDefaultDate] = useState<string | undefined>(undefined);
  const [modalDefaultType, setModalDefaultType] = useState<TransactionType>('expense');
  const [editingExpense, setEditingExpense] = useState<ExpenseWithUser | null>(null);

  function openQuickAdd(dateOverride?: string, typeOverride: TransactionType = 'expense') {
    setEditingExpense(null);
    setModalDefaultDate(dateOverride);
    setModalDefaultType(typeOverride);
    setModalOpen(true);
  }

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }

  // Initial session check
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        const data = await res.json();
        if (active && data.authenticated) {
          setUser(data.user);
          setFamily(data.family);
          setMembers(data.members || []);
        }
      } catch (err) {
        console.error('Session load error:', err);
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const loadExpensesAndSummary = useCallback(
    async (silent = false) => {
      if (!family) return;
      if (!silent) setSyncing(true);
      try {
        const params = new URLSearchParams();
        if (filters.memberId) params.set('memberId', filters.memberId);
        if (filters.category) params.set('category', filters.category);
        if (filters.paymentMethod) params.set('paymentMethod', filters.paymentMethod);
        if (filters.transactionType) params.set('transactionType', filters.transactionType);
        if (filters.startDate) params.set('startDate', filters.startDate);
        if (filters.endDate) params.set('endDate', filters.endDate);
        if (filters.search) params.set('search', filters.search);
        if (filters.recurringOnly) params.set('recurringOnly', 'true');

        params.set('selectedDate', selectedDate);
        params.set('selectedWeekDate', selectedWeekDate);
        params.set('selectedMonth', selectedMonth);
        params.set('selectedYear', String(selectedYear));
        params.set('rangePreset', rangePreset);
        if (rangeStart) params.set('rangeStart', rangeStart);
        if (rangeEnd) params.set('rangeEnd', rangeEnd);

        const res = await fetch(`/api/expenses?${params.toString()}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        setExpenses(data.expenses || []);
        setFilteredTotal(data.filteredTotal || 0);
        setFilteredIncomeTotal(data.filteredIncomeTotal || 0);
        setBills(data.bills || []);
        setSavingsGoals(data.savingsGoals || []);
        setSummary(data.summary || null);
        if (data.family) setFamily(data.family);
        if (data.members) setMembers(data.members);

        const hasAnyFilter =
          filters.memberId ||
          filters.category ||
          filters.paymentMethod ||
          filters.transactionType ||
          filters.startDate ||
          filters.endDate ||
          filters.search ||
          filters.recurringOnly;
        if (!hasAnyFilter) {
          setAllExpensesForReports(data.expenses || []);
        }
      } catch (err) {
        console.error('Sync error:', err);
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [
      family?.family_id,
      filters,
      selectedDate,
      selectedWeekDate,
      selectedMonth,
      selectedYear,
      rangePreset,
      rangeStart,
      rangeEnd,
    ]
  );

  useEffect(() => {
    if (family) {
      loadExpensesAndSummary();
    }
  }, [family?.family_id, loadExpensesAndSummary]);

  useEffect(() => {
    if (!family) return;
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadExpensesAndSummary(true);
      }
    }, 15000);
    const onFocus = () => loadExpensesAndSummary(true);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [family?.family_id, loadExpensesAndSummary]);

  function handleAuthenticated(payload: AuthSessionPayload) {
    setUser(payload.user);
    setFamily(payload.family);
    setMembers(payload.members || []);
    setActiveTab('dashboard');
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setFamily(null);
    setMembers([]);
    setExpenses([]);
    setSummary(null);
    setFilters(DEFAULT_FILTERS);
  }

  async function handleDeleteExpense(expense: ExpenseWithUser) {
    if (!window.confirm(`Delete "${expense.item_name}"?`)) return;
    try {
      const res = await fetch(`/api/expenses/${expense.expense_id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not delete expense.');
        return;
      }
      showToast('Expense deleted.');
      loadExpensesAndSummary();
    } catch {
      showToast('Network error while deleting.');
    }
  }

  function handleFilterByMember(userId: string) {
    setFilters({ ...DEFAULT_FILTERS, memberId: userId });
    setActiveTab('expenses');
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-teal-700 text-white flex items-center justify-center animate-pulse">
            <Home className="w-6 h-6" />
          </div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Loading HomeLedger...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        initialInviteCode={initialInviteCode}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (!family) {
    return (
      <WorkspaceOnboarding
        user={user}
        initialInviteCode={initialInviteCode}
        onComplete={(payload) => {
          handleAuthenticated(payload);
          showToast('Welcome to your Home Workspace!');
        }}
        onLogout={handleLogout}
      />
    );
  }

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'dashboard',
      label: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'expenses',
      label: 'Expenses',
      icon: <Receipt className="w-4 h-4" />,
    },
    {
      id: 'reports',
      label: 'Reports & Export',
      icon: <BarChart3 className="w-4 h-4" />,
    },
    {
      id: 'family',
      label: 'Family Group',
      icon: <Users className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col lg:flex-row pb-20 lg:pb-0 transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#0b1120] border-r border-slate-200/80 dark:border-slate-800/90 z-30">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-600 to-teal-900 border border-gold-400/40 text-white flex items-center justify-center shadow-md shadow-teal-900/20">
              <Home className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                HomeLedger
              </div>
              <div className="text-[11px] font-semibold text-gold-600 dark:text-gold-400 truncate">
                {family.family_name}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingExpense(null);
              setModalOpen(true);
            }}
            className="mt-4 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 hover:from-teal-600 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-teal-700/25 transition"
          >
            <Plus className="w-4 h-4" />
            Quick Add Expense
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${active
                    ? 'bg-teal-50 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Appearance
            </span>
            <ThemeToggle />
          </div>

          <div className="flex items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div
              className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
              style={{ backgroundColor: user.avatar_color }}
            >
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.role} • {family.currency}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Home className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                {activeTab === 'dashboard' && `${family.family_name} Overview`}
                {activeTab === 'expenses' && 'Shared Family Expenses'}
                {activeTab === 'reports' && 'Reports & Backup Export'}
                {activeTab === 'family' && 'Family Workspace & Members'}
              </h1>
              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Firebase Cloud Sync
                </span>
                <span>•</span>
                <span>
                  {members.length} members • {family.currency}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Dark / Bright Mode Switcher */}
            <ThemeToggle />

            <button
              type="button"
              onClick={() => loadExpensesAndSummary()}
              disabled={syncing}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
              title="Refresh data"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingExpense(null);
                setModalOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              Add Expense
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {!summary ? (
            <div className="py-20 text-center text-sm text-slate-400">
              Loading household data...
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardTab
                  summary={summary}
                  family={family}
                  currentUser={user}
                  bills={bills}
                  savingsGoals={savingsGoals}
                  selectedDate={selectedDate}
                  selectedWeekDate={selectedWeekDate}
                  selectedMonth={selectedMonth}
                  selectedYear={selectedYear}
                  rangePreset={rangePreset}
                  rangeStart={rangeStart}
                  rangeEnd={rangeEnd}
                  onSelectRangePreset={handleSelectRangePreset}
                  onSelectCustomRange={handleSelectCustomRange}
                  onChangeDate={handleSyncDate}
                  onChangeWeekDate={handleSyncWeekDate}
                  onChangeMonth={handleSyncMonth}
                  onChangeYear={handleSyncYear}
                  onQuickAdd={(dateOverride, typeOverride) =>
                    openQuickAdd(dateOverride, typeOverride || 'expense')
                  }
                  onEditExpense={(exp) => {
                    setEditingExpense(exp);
                    setModalOpen(true);
                  }}
                  onDeleteExpense={handleDeleteExpense}
                  onFilterByMember={handleFilterByMember}
                  onRefreshWithToast={(msg) => {
                    showToast(msg);
                    loadExpensesAndSummary();
                  }}
                />
              )}

              {activeTab === 'expenses' && (
                <ExpensesTab
                  expenses={expenses}
                  filteredTotal={filteredTotal}
                  filteredIncomeTotal={filteredIncomeTotal}
                  family={family}
                  members={members}
                  currentUser={user}
                  filters={filters}
                  onChangeFilters={setFilters}
                  onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                  onQuickAdd={(typeOverride) =>
                    openQuickAdd(undefined, typeOverride || 'expense')
                  }
                  onEditExpense={(exp) => {
                    setEditingExpense(exp);
                    setModalOpen(true);
                  }}
                  onDeleteExpense={handleDeleteExpense}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsExportTab
                  summary={summary}
                  allExpenses={
                    allExpensesForReports.length > 0
                      ? allExpensesForReports
                      : expenses
                  }
                  family={family}
                  selectedMonth={selectedMonth}
                  selectedYear={selectedYear}
                  onChangeMonth={setSelectedMonth}
                  onChangeYear={setSelectedYear}
                  onEditExpense={(exp) => {
                    setEditingExpense(exp);
                    setModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'family' && (
                <FamilySettingsTab
                  family={family}
                  members={members}
                  currentUser={user}
                  onUpdated={(payload, message) => {
                    setUser(payload.user);
                    setFamily(payload.family);
                    setMembers(payload.members || []);
                    showToast(message);
                    loadExpensesAndSummary();
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 z-30">
        <div className="grid grid-cols-5 items-center max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold ${activeTab === 'dashboard'
                ? 'text-teal-700 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
              }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            Overview
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('expenses')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold ${activeTab === 'expenses'
                ? 'text-teal-700 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
              }`}
          >
            <Receipt className="w-5 h-5" />
            Expenses
          </button>

          {/* Center Prominent Quick Add Button */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                setEditingExpense(null);
                setModalOpen(true);
              }}
              className="-mt-6 w-12 h-12 rounded-2xl bg-teal-700 hover:bg-teal-600 text-white shadow-lg shadow-teal-700/35 flex items-center justify-center transition active:scale-95"
              aria-label="Quick Add Expense"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold ${activeTab === 'reports'
                ? 'text-teal-700 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
              }`}
          >
            <BarChart3 className="w-5 h-5" />
            Reports
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('family')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold ${activeTab === 'family'
                ? 'text-teal-700 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
              }`}
          >
            <Users className="w-5 h-5" />
            Family
          </button>
        </div>
      </nav>

      {/* Quick Add / Edit Expense & Income Modal */}
      <ExpenseModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingExpense(null);
          setModalDefaultDate(undefined);
        }}
        onSaved={(msg) => {
          showToast(msg);
          loadExpensesAndSummary();
        }}
        currentUser={user}
        members={members}
        currency={family.currency}
        defaultDate={modalDefaultDate}
        defaultType={modalDefaultType}
        editingExpense={editingExpense}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 sm:right-6 z-50 bg-slate-900 dark:bg-slate-800 border border-slate-700 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
          {toast}
        </div>
      )}
    </div>
  );
}
