'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
});

const STORAGE_KEY = 'homeledger_theme';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('light');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const initial: ThemeMode =
        saved === 'dark' || saved === 'light'
          ? saved
          : document.documentElement.classList.contains('dark')
          ? 'dark'
          : 'light';
      setThemeState(initial);
      document.documentElement.classList.toggle('dark', initial === 'dark');
    } catch {
      // ignore storage errors
    }
  }, []);

  function setTheme(mode: ThemeMode) {
    setThemeState(mode);
    document.documentElement.classList.toggle('dark', mode === 'dark');
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }

  function toggleTheme() {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to Bright Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Bright Mode' : 'Switch to Dark Mode'}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border transition font-semibold text-xs ${
        compact ? 'p-2' : 'px-3 py-2'
      } border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300`}
    >
      {isDark ? (
        <>
          <Sun className="w-4 h-4 text-amber-400" />
          {!compact && <span className="text-slate-200">Bright</span>}
        </>
      ) : (
        <>
          <Moon className="w-4 h-4 text-slate-600" />
          {!compact && <span className="text-slate-700">Dark</span>}
        </>
      )}
    </button>
  );
}
