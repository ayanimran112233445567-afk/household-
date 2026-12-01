'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, Database, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';

const RECOMMENDED_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}`;

export default function FirebaseStatusBanner() {
  const [status, setStatus] = useState<{
    checked: boolean;
    connected: boolean;
    permissionDenied: boolean;
    missingConfig: boolean;
    projectId: string;
  }>({
    checked: false,
    connected: false,
    permissionDenied: false,
    missingConfig: false,
    projectId: '',
  });
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);

  async function checkStatus() {
    setChecking(true);
    try {
      const res = await fetch('/api/firebase-status', { cache: 'no-store' });
      const data = await res.json();
      setStatus({
        checked: true,
        connected: Boolean(data.connected),
        permissionDenied: Boolean(data.permissionDenied),
        missingConfig: Boolean(data.missingConfig),
        projectId: data.projectId || '',
      });
    } catch {
      setStatus((prev) => ({ ...prev, checked: true, connected: false }));
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    checkStatus();
  }, []);

  if (!status.checked) return null;

  if (status.missingConfig) {
    return (
      <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200 text-xs flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <div className="font-extrabold">Firebase Environment Variables Missing</div>
          <p className="text-[11px] opacity-85 mt-0.5">
            Add your Firebase keys in <code>.env</code> (local) or Vercel Project Settings →
            Environment Variables (production), then redeploy.
          </p>
        </div>
      </div>
    );
  }

  if (status.connected) {
    return (
      <div className="mb-4 px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold">
          <Database className="w-3.5 h-3.5" />
          <span>Firebase Cloud Firestore Connected ({status.projectId})</span>
        </div>
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
      </div>
    );
  }

  if (status.permissionDenied) {
    return (
      <div className="mb-5 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <div className="font-extrabold">
                One-Time Step: Enable Firestore Rules for &ldquo;{status.projectId}&rdquo;
              </div>
              <p className="text-[11px] opacity-85 mt-0.5">
                Your Firebase project is connected, but Firestore is in locked mode. Copy these
                rules and click <strong>Publish</strong> in Firebase Console → Firestore Database → Rules:
              </p>
            </div>
          </div>
        </div>

        <pre className="p-2.5 rounded-xl bg-slate-900 text-teal-200 text-[10px] overflow-x-auto leading-relaxed">
          {RECOMMENDED_RULES}
        </pre>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(RECOMMENDED_RULES);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 transition"
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Rules Copied!' : 'Copy Rules'}
          </button>

          <a
            href={`https://console.firebase.google.com/project/${status.projectId}/firestore/rules`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold transition"
          >
            Open Firebase Rules
            <ExternalLink className="w-3 h-3" />
          </a>

          <button
            type="button"
            disabled={checking}
            onClick={checkStatus}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-amber-400 dark:border-amber-700 text-[11px] font-bold hover:bg-amber-100 dark:hover:bg-amber-900/40 transition"
          >
            <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
            Re-check
          </button>
        </div>
      </div>
    );
  }

  return null;
}
