'use client';

import React, { useState } from 'react';
import {
  Copy,
  Check,
  RefreshCw,
  Shield,
  Users,
  Link as LinkIcon,
  Save,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { CURRENCIES, formatCurrency } from '@/lib/constants';
import type { AuthSessionPayload, FamilyRecord, UserRecord } from '@/lib/types';

interface FamilySettingsTabProps {
  family: FamilyRecord;
  members: UserRecord[];
  currentUser: UserRecord;
  onUpdated: (payload: AuthSessionPayload, message: string) => void;
}

export default function FamilySettingsTab({
  family,
  members,
  currentUser,
  onUpdated,
}: FamilySettingsTabProps) {
  const isAdmin = currentUser.role === 'Admin';

  const [familyName, setFamilyName] = useState(family.family_name);
  const [monthlyBudget, setMonthlyBudget] = useState(String(family.monthly_budget));
  const [currency, setCurrency] = useState(family.currency);
  const [joinCode, setJoinCode] = useState('');

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const inviteLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/join?code=${family.invite_code}`
      : `/join?code=${family.invite_code}`;

  function copyText(text: string, type: 'code' | 'link') {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
    if (type === 'code') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  }

  async function patchFamily(body: Record<string, unknown>, successMsg: string) {
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/family', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Update failed.');
        return;
      }
      onUpdated(
        {
          user: data.user,
          family: data.family,
          members: data.members || [],
        },
        successMsg
      );
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    await patchFamily(
      {
        family_name: familyName,
        monthly_budget: Number(monthlyBudget),
        currency,
      },
      'Household budget & settings updated!'
    );
  }

  async function handleSwitchWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/family/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invite_code: joinCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not join workspace.');
        return;
      }
      setJoinCode('');
      onUpdated(
        {
          user: data.user,
          family: data.family,
          members: data.members || [],
        },
        `Joined ${data.family.family_name}!`
      );
    } catch {
      setError('Network error.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Invite Family Members Card */}
      <div className="bg-gradient-to-br from-teal-700 to-teal-900 text-white rounded-3xl p-6 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-200 bg-white/10 px-2.5 py-1 rounded-full">
              <UserPlus className="w-3.5 h-3.5" />
              Invite Family Members
            </div>
            <h2 className="text-xl font-extrabold mt-2">
              Share your Home Workspace
            </h2>
            <p className="text-xs text-teal-100/90 mt-1 max-w-md">
              Send this invite code or link to your spouse, parents, or siblings so they can
              join <strong>{family.family_name}</strong> and log shared expenses.
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-4 space-y-3 min-w-[260px]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-teal-200 font-semibold">
                  Family Invite Code
                </div>
                <div className="text-xl font-mono font-extrabold tracking-widest">
                  {family.invite_code}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(family.invite_code, 'code')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-teal-900 font-bold text-xs hover:bg-teal-50 transition"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-white/15">
              <button
                type="button"
                onClick={() => copyText(inviteLink, 'link')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition"
              >
                <LinkIcon className="w-3.5 h-3.5" />
                {copiedLink ? 'Invite Link Copied!' : 'Copy Invite Link'}
              </button>

              {isAdmin && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    patchFamily(
                      { regenerateInviteCode: true },
                      'Generated a new family invite code!'
                    )
                  }
                  className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition"
                  title="Regenerate Invite Code"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Household Budget & Currency Settings */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Household Budget & Settings
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAdmin
                  ? 'Manage monthly budget limits and preferred currency'
                  : 'Only the Family Admin can edit budget settings'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              <Shield className="w-3 h-3 text-teal-700 dark:text-teal-400" />
              {currentUser.role}
            </span>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Family / Household Name
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                required
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/50 disabled:text-slate-500 focus:border-teal-600 outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Monthly Budget Limit
                </label>
                <input
                  type="number"
                  step="any"
                  min="1"
                  disabled={!isAdmin}
                  required
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/50 disabled:text-slate-500 focus:border-teal-600 outline-none text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Currency
                </label>
                <select
                  disabled={!isAdmin}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/50 disabled:text-slate-500 focus:border-teal-600 outline-none text-sm"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
              Current active monthly target:{' '}
              <strong className="text-slate-900 dark:text-white tabular-nums">
                {formatCurrency(family.monthly_budget, family.currency)}
              </strong>
            </div>

            {isAdmin && (
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Household Settings'}
              </button>
            )}
          </form>
        </div>

        {/* Household Members List */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Family Members ({members.length})
                </h3>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {members.map((m) => {
                const isSelf = m.user_id === currentUser.user_id;
                return (
                  <div
                    key={m.user_id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: m.avatar_color }}
                      >
                        {m.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {m.name}{' '}
                          {isSelf && (
                            <span className="text-xs text-teal-700 dark:text-teal-400">
                              (You)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {m.email}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isAdmin && !isSelf ? (
                        <>
                          <select
                            value={m.role}
                            onChange={(e) =>
                              patchFamily(
                                {
                                  updateMemberId: m.user_id,
                                  newRole: e.target.value,
                                },
                                `Updated ${m.name}'s role to ${e.target.value}`
                              )
                            }
                            className="text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                          >
                            <option value="Member">Member</option>
                            <option value="Admin">Admin</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remove ${m.name} from ${family.family_name}?`
                                )
                              ) {
                                patchFamily(
                                  { removeMemberId: m.user_id },
                                  `Removed ${m.name} from the workspace`
                                );
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950"
                            title="Remove member"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${m.role === 'Admin'
                              ? 'bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                        >
                          {m.role}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Join Another Workspace */}
          <form
            onSubmit={handleSwitchWorkspace}
            className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800"
          >
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Switch to another Family Workspace
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter invite code..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-mono uppercase outline-none focus:border-teal-600"
              />
              <button
                type="submit"
                disabled={saving || !joinCode.trim()}
                className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold transition"
              >
                Join
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
