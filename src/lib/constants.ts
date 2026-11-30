export const EXPENSE_CATEGORIES = [
  'Groceries',
  'Utilities/Bills',
  'Food & Dining',
  'Transport/Fuel',
  'Healthcare',
  'Shopping',
  'Education',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const PAYMENT_METHODS = [
  'Cash',
  'Card',
  'Bank Transfer/Mobile Wallet',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const DEFAULT_CURRENCY = 'PKR';
export const DEFAULT_MONTHLY_BUDGET = 150000;

export const CURRENCIES = [
  { code: 'PKR', symbol: 'Rs ', name: 'Pakistani Rupee (PKR - Rs)' },
  { code: 'USD', symbol: '$', name: 'US Dollar (USD)' },
  { code: 'EUR', symbol: '€', name: 'Euro (EUR)' },
  { code: 'GBP', symbol: '£', name: 'British Pound (GBP)' },
  { code: 'AED', symbol: 'AED ', name: 'UAE Dirham (AED)' },
  { code: 'SAR', symbol: 'SAR ', name: 'Saudi Riyal (SAR)' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar (CAD)' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar (AUD)' },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]['code'];

export const CATEGORY_META: Record<
  ExpenseCategory,
  { color: string; bg: string; text: string; shortLabel: string }
> = {
  Groceries: {
    color: '#0d9488',
    bg: 'bg-teal-50 dark:bg-teal-950/60',
    text: 'text-teal-700 dark:text-teal-300',
    shortLabel: 'Groceries',
  },
  'Utilities/Bills': {
    color: '#2563eb',
    bg: 'bg-blue-50 dark:bg-blue-950/60',
    text: 'text-blue-700 dark:text-blue-300',
    shortLabel: 'Utilities',
  },
  'Food & Dining': {
    color: '#ea580c',
    bg: 'bg-orange-50 dark:bg-orange-950/60',
    text: 'text-orange-700 dark:text-orange-300',
    shortLabel: 'Food',
  },
  'Transport/Fuel': {
    color: '#7c3aed',
    bg: 'bg-violet-50 dark:bg-violet-950/60',
    text: 'text-violet-700 dark:text-violet-300',
    shortLabel: 'Transport',
  },
  Healthcare: {
    color: '#e11d48',
    bg: 'bg-rose-50 dark:bg-rose-950/60',
    text: 'text-rose-700 dark:text-rose-300',
    shortLabel: 'Health',
  },
  Shopping: {
    color: '#db2777',
    bg: 'bg-pink-50 dark:bg-pink-950/60',
    text: 'text-pink-700 dark:text-pink-300',
    shortLabel: 'Shopping',
  },
  Education: {
    color: '#d97706',
    bg: 'bg-amber-50 dark:bg-amber-950/60',
    text: 'text-amber-700 dark:text-amber-300',
    shortLabel: 'Education',
  },
  Other: {
    color: '#64748b',
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    shortLabel: 'Other',
  },
};

export const AVATAR_COLORS = [
  '#0d9488',
  '#2563eb',
  '#7c3aed',
  '#ea580c',
  '#db2777',
  '#059669',
  '#d97706',
];

export function getCurrencySymbol(code: string): string {
  const found = CURRENCIES.find((c) => c.code === code);
  return found ? found.symbol : `${code} `;
}

export function formatCurrency(amount: number, currency: string = DEFAULT_CURRENCY): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'PKR') {
    const hasDecimals = Math.abs(safe % 1) > 0.001;
    const formatted = Math.abs(safe).toLocaleString('en-PK', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    });
    return `${safe < 0 ? '-' : ''}Rs ${formatted}`;
  }
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    const symbol = getCurrencySymbol(currency);
    return `${symbol}${safe.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekBoundsMondayToSunday(referenceDateStr?: string): {
  start: string;
  end: string;
  days: { date: string; label: string; shortLabel: string }[];
} {
  const base = referenceDateStr
    ? new Date(`${referenceDateStr}T12:00:00`)
    : new Date();
  const dayOfWeek = base.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(base);
  monday.setDate(base.getDate() + diffToMonday);

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const fullNames = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ];
  const days: { date: string; label: string; shortLabel: string }[] = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    days.push({ date: iso, label: fullNames[i], shortLabel: dayNames[i] });
  }

  return {
    start: days[0].date,
    end: days[6].date,
    days,
  };
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export type DateRangePresetKey =
  | '0D'
  | '7D'
  | 'MTD'
  | '30D'
  | 'QTD'
  | '90D'
  | '6M'
  | 'YTD'
  | '1Y'
  | 'ALL'
  | 'CUSTOM';

export const DATE_RANGE_PRESETS: {
  key: Exclude<DateRangePresetKey, 'CUSTOM'>;
  label: string;
  fullName: string;
  explanation: string;
}[] = [
  { key: '0D', label: '0D (Today)', fullName: 'Today (0 Days)', explanation: 'Expenses logged today only' },
  { key: '7D', label: '7D', fullName: 'Last 7 Days', explanation: 'Rolling past 7 days including today' },
  { key: 'MTD', label: 'MTD', fullName: 'Month-to-Date', explanation: 'From 1st of this month up to today' },
  { key: '30D', label: '30D', fullName: 'Last 30 Days', explanation: 'Rolling past 30 days up to today' },
  { key: 'QTD', label: 'QTD', fullName: 'Quarter-to-Date', explanation: 'From start of current quarter up to today' },
  { key: '90D', label: '90D', fullName: 'Last 90 Days', explanation: 'Rolling past 90 days (3 months) up to today' },
  { key: '6M', label: '6M', fullName: 'Last 6 Months', explanation: 'Past 6 months of household spending' },
  { key: 'YTD', label: 'YTD', fullName: 'Year-to-Date', explanation: 'From Jan 1 of this year up to today' },
  { key: '1Y', label: '1Y', fullName: 'Last 1 Year', explanation: 'Rolling full 12 months (365 days) up to today' },
  { key: 'ALL', label: 'ALL', fullName: 'All Time', explanation: 'Entire household archive across all dates' },
];

export function computeDateRangeFromPreset(
  preset: Exclude<DateRangePresetKey, 'CUSTOM'>,
  referenceToday?: string
): { start: string; end: string } {
  const today = referenceToday || getTodayISO();
  const base = new Date(`${today}T12:00:00`);
  const y = base.getFullYear();
  const m = base.getMonth(); // 0..11

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;

  switch (preset) {
    case '0D':
      return { start: today, end: today };
    case '7D': {
      const s = new Date(base);
      s.setDate(s.getDate() - 6);
      return { start: fmt(s), end: today };
    }
    case 'MTD':
      return { start: `${y}-${String(m + 1).padStart(2, '0')}-01`, end: today };
    case '30D': {
      const s = new Date(base);
      s.setDate(s.getDate() - 29);
      return { start: fmt(s), end: today };
    }
    case 'QTD': {
      const qStartMonth = Math.floor(m / 3) * 3 + 1; // 1, 4, 7, 10
      return { start: `${y}-${String(qStartMonth).padStart(2, '0')}-01`, end: today };
    }
    case '90D': {
      const s = new Date(base);
      s.setDate(s.getDate() - 89);
      return { start: fmt(s), end: today };
    }
    case '6M': {
      const s = new Date(base);
      s.setMonth(s.getMonth() - 6);
      s.setDate(s.getDate() + 1);
      return { start: fmt(s), end: today };
    }
    case 'YTD':
      return { start: `${y}-01-01`, end: today };
    case '1Y': {
      const s = new Date(base);
      s.setFullYear(s.getFullYear() - 1);
      s.setDate(s.getDate() + 1);
      return { start: fmt(s), end: today };
    }
    case 'ALL':
      return { start: '', end: '' };
  }
}
