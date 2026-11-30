'use client';

import React, { useState } from 'react';
import { Home, UserPlus, LogOut, PlusCircle } from 'lucide-react';
import { CURRENCIES, DEFAULT_CURRENCY, DEFAULT_MONTHLY_BUDGET } from '@/lib/constants';
import type { AuthSessionPayload, UserRecord } from '@/lib/types';
import { ThemeToggle } from './ThemeProvider';

interface WorkspaceOnboardingProps {
  user: UserRecord;
  initialInviteCode?: string;
  onComplete: (payload: AuthSessionPayload) => void;
  onLogout: () => void;
}

export default function WorkspaceOnboarding({
  user,
  initialInviteCode = '',
  onComplete,
  onLogout,
}: WorkspaceOnboardingProps) {
  const [mode, setMode] = useState<'create' | 'join'>(
    initialInviteCode ? 'join' : 'create'
  );
  const [familyName, setFamilyName] = useState(`${user.name.split(' ')[0]}'s Household`);
  const [monthlyBudget, setMonthlyBudget] = useState(String(DEFAULT_MONTHLY_BUDGET));
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/family', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          family_name: familyName,
          monthly_budget: Number(monthlyBudget),
          currency,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create household.');
        return;
      }
      onComplete({
        user: data.user,
        family: data.family,
        members: data.members || [],
      });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/family/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invite_code: inviteCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not join household.');
        return;
      }
      onComplete({
        user: data.user,
        family: data.family,
        members: data.members || [],
      });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 transition-colors">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-2 mb-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Home className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                Welcome, {user.name}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Set up or join your shared Home Workspace
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('create');
              setError('');
            }}
            className={`p-4 rounded-2xl border-2 text-left transition ${
              mode === 'create'
                ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/50'
                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <PlusCircle className="w-5 h-5 text-teal-700 dark:text-teal-400 mb-2" />
            <div className="font-bold text-sm text-slate-900 dark:text-white">
              Create Workspace
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Start a new family group as Admin
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('join');
              setError('');
            }}
            className={`p-4 rounded-2xl border-2 text-left transition ${
              mode === 'join'
                ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/50'
                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <UserPlus className="w-5 h-5 text-teal-700 dark:text-teal-400 mb-2" />
            <div className="font-bold text-sm text-slate-900 dark:text-white">
              Join via Invite Code
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Enter a code shared by your family
            </div>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
            {error}
          </div>
        )}

        {mode === 'create' ? (
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Family / Household Name
              </label>
              <input
                type="text"
                required
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                placeholder="e.g., The Ashraf Household"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Monthly Budget Limit (Rs)
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-sm"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-60 text-white font-semibold text-sm transition"
            >
              {loading ? 'Creating...' : 'Create Home Workspace'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Family Invite Code
              </label>
              <input
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="e.g., HOME-DEMO26"
                className="w-full px-3.5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 outline-none text-base font-mono uppercase tracking-wider text-center"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 text-center">
                Ask your Family Admin for the workspace code, or try{' '}
                <button
                  type="button"
                  onClick={() => setInviteCode('HOME-DEMO26')}
                  className="font-mono font-semibold text-teal-700 dark:text-teal-400 underline"
                >
                  HOME-DEMO26
                </button>
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-60 text-white font-semibold text-sm transition"
            >
              {loading ? 'Joining...' : 'Join Family Workspace'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
