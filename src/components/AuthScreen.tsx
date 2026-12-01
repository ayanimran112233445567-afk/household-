'use client';

import React, { useState } from 'react';
import {
  Home,
  ShieldCheck,
  Users,
  PieChart,
  Zap,
  ArrowRight,
  Sparkles,
  X,
} from 'lucide-react';
import { CURRENCIES, DEFAULT_CURRENCY, DEFAULT_MONTHLY_BUDGET } from '@/lib/constants';
import type { AuthSessionPayload } from '@/lib/types';
import { ThemeToggle } from './ThemeProvider';
import FirebaseStatusBanner from './FirebaseStatusBanner';

interface AuthScreenProps {
  initialInviteCode?: string;
  onAuthenticated: (payload: AuthSessionPayload) => void;
}

export default function AuthScreen({
  initialInviteCode = '',
  onAuthenticated,
}: AuthScreenProps) {
  const [tab, setTab] = useState<'login' | 'register'>(
    initialInviteCode ? 'register' : 'login'
  );
  const [workspaceMode, setWorkspaceMode] = useState<'create' | 'join'>(
    initialInviteCode ? 'join' : 'create'
  );

  // Login / Register fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [monthlyBudget, setMonthlyBudget] = useState(String(DEFAULT_MONTHLY_BUDGET));
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [inviteCode, setInviteCode] = useState(initialInviteCode);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Google local one-click modal
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint =
        tab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        tab === 'login'
          ? { email, password }
          : {
              name,
              email,
              password,
              mode: workspaceMode,
              familyName,
              monthlyBudget: Number(monthlyBudget),
              currency,
              inviteCode,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      onAuthenticated({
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

  async function handleDemoLogin(demoEmail = 'demo@homeledger.app') {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demo: true, demoEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not load demo household.');
        return;
      }
      onAuthenticated({
        user: data.user,
        family: data.family,
        members: data.members || [],
      });
    } catch {
      setError('Could not connect to server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: googleEmail,
          name: googleName,
          inviteCode: inviteCode || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Google sign-in failed.');
        return;
      }
      setShowGoogleModal(false);
      onAuthenticated({
        user: data.user,
        family: data.family,
        members: data.members || [],
      });
    } catch {
      setError('Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/40 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col lg:flex-row transition-colors">
      {/* Left Hero Panel */}
      <div className="lg:w-[46%] luxury-hero text-white p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden dark:border-r dark:border-slate-800/80">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-gold-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-teal-400/15 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3 mb-8">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-500 to-teal-700 border border-gold-400/40 flex items-center justify-center shadow-lg shadow-teal-500/25">
              <Home className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-xl font-extrabold tracking-tight">HomeLedger</span>
              <span className="block text-[11px] text-gold-300 font-semibold uppercase tracking-wider">
                Luxury Family Wealth & Expense Suite • PKR
              </span>
            </div>
          </div>

          <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight mb-4">
            Executive clarity for your household finances.
          </h1>
          <p className="text-slate-300 text-sm lg:text-base leading-relaxed max-w-md mb-8">
            Track daily spending, utility bills, petrol, groceries, and recurring monthly
            commitments in Pakistani Rupees (Rs) with complete Daily, Weekly, Monthly, Yearly,
            and 2-Year time-to-time analytics.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <Zap className="w-5 h-5 text-teal-400 mb-2" />
              <h3 className="font-semibold text-sm mb-1">10-Second Entry</h3>
              <p className="text-xs text-slate-400">
                Quick mobile-first form with smart category pills and recurring monthly bills.
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <Users className="w-5 h-5 text-teal-400 mb-2" />
              <h3 className="font-semibold text-sm mb-1">Shared Home Workspace</h3>
              <p className="text-xs text-slate-400">
                Invite parents, spouse, or siblings with a unique family code or link.
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <PieChart className="w-5 h-5 text-teal-400 mb-2" />
              <h3 className="font-semibold text-sm mb-1">Auto-Aggregated Charts</h3>
              <p className="text-xs text-slate-400">
                Daily, Mon–Sun weekly, monthly budget pace, and full-year comparisons.
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <ShieldCheck className="w-5 h-5 text-teal-400 mb-2" />
              <h3 className="font-semibold text-sm mb-1">Private Family Data</h3>
              <p className="text-xs text-slate-400">
                Strictly isolated by household workspace with one-click CSV & Excel backup.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <span>Pakistani Rupee (PKR) • Bright & Dark Mode</span>
          <span className="text-teal-300 font-medium">SRS v1.0 Complete</span>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="flex-1 flex flex-col items-center justify-center p-5 sm:p-8 lg:p-12 relative">
        <div className="w-full max-w-md flex justify-end mb-3">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-xl shadow-slate-200/70 dark:shadow-black/40 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8">
          <FirebaseStatusBanner />
          {/* Quick Demo Banner */}
          <div className="mb-6 p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800/80 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 dark:text-teal-300 uppercase tracking-wide">
                <Sparkles className="w-3.5 h-3.5" />
                Instant Demo Household
              </div>
              <p className="text-xs text-teal-700 dark:text-teal-200/80 mt-0.5">
                PKR family demo (Code: <span className="font-mono font-semibold">HOME-DEMO26</span>)
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemoLogin('demo@homeledger.app')}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold transition shadow-sm"
            >
              Try Demo
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition ${
                tab === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition ${
                tab === 'register'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Imran Ashraf"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 outline-none text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tab === 'register' ? 'At least 6 characters' : '••••••••'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 outline-none text-sm"
              />
            </div>

            {tab === 'register' && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Home Workspace Setup
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWorkspaceMode('create')}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      workspaceMode === 'create'
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-bold">Create Family</div>
                    <div className="text-[11px] opacity-75">I am Family Admin</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkspaceMode('join')}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      workspaceMode === 'join'
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-bold">Join Family</div>
                    <div className="text-[11px] opacity-75">I have an invite code</div>
                  </button>
                </div>

                {workspaceMode === 'create' ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      required
                      value={familyName}
                      onChange={(e) => setFamilyName(e.target.value)}
                      placeholder="Household Name (e.g., The Ashraf Family)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 outline-none text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                          Monthly Budget (Rs)
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="any"
                          required
                          value={monthlyBudget}
                          onChange={(e) => setMonthlyBudget(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                          Currency
                        </label>
                        <select
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 outline-none text-sm"
                        >
                          {CURRENCIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.code} ({c.symbol.trim()})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <input
                      type="text"
                      required
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="Enter Invite Code (e.g., HOME-DEMO26)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 outline-none text-sm font-mono uppercase"
                    />
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-60 text-white font-semibold text-sm transition shadow-md shadow-teal-700/20"
            >
              {loading
                ? 'Please wait...'
                : tab === 'login'
                ? 'Sign In to Household'
                : 'Create Account & Continue'}
            </button>
          </form>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white dark:bg-slate-900 px-3 text-slate-400 font-medium">or</span>
            </div>
          </div>

          {/* One-Click Google Sign-In */}
          <button
            type="button"
            disabled={loading}
            onClick={() => setShowGoogleModal(true)}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm flex items-center justify-center gap-2.5 transition"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            Continue with Google
          </button>

          {tab === 'login' && (
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
              <div className="font-semibold text-slate-600 dark:text-slate-300">
                Demo Accounts (password: demo1234):
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleDemoLogin('demo@homeledger.app')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950 hover:text-teal-800 dark:hover:text-teal-300 transition font-semibold"
                >
                  Imran (Admin)
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoLogin('omar@homeledger.app')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950 hover:text-teal-800 dark:hover:text-teal-300 transition font-semibold"
                >
                  Amina (Admin)
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoLogin('zara@homeledger.app')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950 hover:text-teal-800 dark:hover:text-teal-300 transition font-semibold"
                >
                  Omar (Member)
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoLogin('daughter@homeledger.app')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950 hover:text-teal-800 dark:hover:text-teal-300 transition font-semibold"
                >
                  Zara (Member)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Local Google Account Picker Modal */}
      {showGoogleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  Google Sign-In
                </span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
                  Local Mode
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Choose a quick account or enter your Google email to sign in without external OAuth keys.
            </p>
            <div className="space-y-2 mb-4">
              {[
                { name: 'Amina Ashraf (Demo Admin)', email: 'demo@homeledger.app' },
                { name: 'Omar Ashraf (Demo Member)', email: 'omar@homeledger.app' },
              ].map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  onClick={() => handleDemoLogin(acct.email)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-teal-500 hover:bg-teal-50/40 dark:hover:bg-teal-950/40 text-left transition"
                >
                  <div className="w-8 h-8 rounded-full bg-teal-600 text-white font-bold text-xs flex items-center justify-center">
                    {acct.name[0]}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {acct.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {acct.email}
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <form onSubmit={handleGoogleSignIn} className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <input
                type="text"
                required
                value={googleName}
                onChange={(e) => setGoogleName(e.target.value)}
                placeholder="Your Full Name"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm outline-none focus:border-teal-600"
              />
              <input
                type="email"
                required
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                placeholder="yourname@gmail.com"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm outline-none focus:border-teal-600"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-sm font-semibold transition"
              >
                Continue with Google Account
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
