'use client';

import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_STORAGE_KEY = 'homeledger_pwa_install_dismissed';

export default function PwaManager() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Register Service Worker for fast static asset loading & offline fallback
    if ('serviceWorker' in navigator) {
      const registerSw = () => {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/', updateViaCache: 'none' })
          .then((registration) => {
            registration.update().catch(() => {});
          })
          .catch(() => {
            // Silently ignore registration failures (e.g. private browsing restrictions)
          });
      };

      if (document.readyState === 'complete') {
        registerSw();
      } else {
        window.addEventListener('load', registerSw, { once: true });
      }
    }

    // Do not show install banner if already running in standalone PWA mode
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (isStandalone) return;

    try {
      const wasDismissed = sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1';
      setDismissed(wasDismissed);
    } catch {
      setDismissed(false);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (!installPrompt || installing) return;
    setInstalling(true);
    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') {
        setInstallPrompt(null);
      }
    } catch {
      // Ignore user cancellation errors
    } finally {
      setInstalling(false);
    }
  }

  function handleDismiss() {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }

  if (!installPrompt || dismissed) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-2xl bg-slate-900/95 dark:bg-slate-800/95 text-white border border-teal-500/40 shadow-2xl shadow-slate-900/30 px-3.5 py-2.5 backdrop-blur-md">
      <button
        type="button"
        onClick={handleInstallClick}
        disabled={installing}
        className="inline-flex items-center gap-2 text-xs font-semibold text-white hover:text-teal-300 transition disabled:opacity-60"
      >
        <span className="w-7 h-7 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
          <Download className="w-3.5 h-3.5 text-white" />
        </span>
        <span className="text-left leading-tight">
          <span className="block font-bold">Install HomeLedger</span>
          <span className="block text-[10px] text-slate-300 font-normal">
            Add to home screen
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install prompt"
        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
