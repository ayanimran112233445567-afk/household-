'use client';

import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
  Legend,
} from 'recharts';
import { formatCurrency } from '@/lib/constants';
import type { CategoryTotal, IncomeVsExpenseMonth, MemberTotal } from '@/lib/types';
import { useTheme } from './ThemeProvider';

function useChartTheme() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  return {
    isDark,
    gridStroke: isDark ? '#1e293b' : '#e2e8f0',
    tickFill: isDark ? '#94a3b8' : '#64748b',
    cursorFill: isDark ? 'rgba(30, 41, 59, 0.55)' : 'rgba(241, 245, 249, 0.85)',
    tooltipStyle: {
      borderRadius: '14px',
      border: isDark ? '1px solid rgba(212, 154, 36, 0.35)' : '1px solid #e2e8f0',
      backgroundColor: isDark ? '#0b1220' : '#ffffff',
      color: isDark ? '#f8fafc' : '#0f172a',
      fontSize: '12px',
      boxShadow: '0 16px 32px -8px rgb(0 0 0 / 0.3)',
    },
    tooltipItemStyle: {
      color: isDark ? '#f8fafc' : '#0f172a',
    },
  };
}

export function IncomeVsExpenseBarChart({
  data,
  currency,
}: {
  data: IncomeVsExpenseMonth[];
  currency: string;
}) {
  const ct = useChartTheme();

  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-slate-400">
        No monthly income/expense data available yet.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ct.gridStroke} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) =>
              v === 0 ? '0' : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`
            }
          />
          <Tooltip
            cursor={{ fill: ct.cursorFill }}
            formatter={(value, name) => [
              formatCurrency(Number(value ?? 0), currency),
              name === 'income' ? 'Monthly Income' : 'Monthly Expenses',
            ]}
            labelFormatter={(label, payload) => {
              const row = (
                payload?.[0] as { payload?: { savings?: number } } | undefined
              )?.payload;
              const sav = row?.savings ?? 0;
              return `${label} • Net: ${sav >= 0 ? '+' : ''}${formatCurrency(sav, currency)}`;
            }}
            contentStyle={ct.tooltipStyle}
            itemStyle={ct.tooltipItemStyle}
          />
          <Legend
            iconType="circle"
            wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
          />
          <Bar
            dataKey="income"
            name="Income"
            fill="#10b981"
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
          <Bar
            dataKey="expense"
            name="Expenses"
            fill="#f43f5e"
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RangeTimelineChart({
  data,
  bucketMode,
  currency,
  onSelectDate,
}: {
  data: { key: string; label: string; date: string; total: number; count: number }[];
  bucketMode: 'day' | 'month';
  currency: string;
  onSelectDate?: (dateIso: string) => void;
}) {
  const ct = useChartTheme();

  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-slate-400">
        No transactions recorded in this date range.
      </div>
    );
  }

  if (bucketMode === 'month') {
    return (
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 10, left: -2, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ct.gridStroke} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: ct.tickFill }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: ct.tickFill }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) =>
                v === 0 ? '0' : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`
              }
            />
            <Tooltip
              cursor={{ fill: ct.cursorFill }}
              formatter={(value) => [formatCurrency(Number(value ?? 0), currency), 'Monthly Spend']}
              labelFormatter={(label, payload) => {
                const row = (
                  payload?.[0] as { payload?: { count?: number } } | undefined
                )?.payload;
                return `${label} • ${row?.count ?? 0} entries`;
              }}
              contentStyle={ct.tooltipStyle}
              itemStyle={ct.tooltipItemStyle}
            />
            <Bar dataKey="total" fill="#14b8a6" radius={[8, 8, 0, 0]} maxBarSize={38} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 10, left: -2, bottom: 0 }}
          onClick={(state) => {
            const label = state?.activeLabel;
            if (label && onSelectDate) {
              const found = data.find((d) => d.label === label);
              if (found) onSelectDate(found.date);
            }
          }}
        >
          <defs>
            <linearGradient id="rangeFlowGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#d49a24" stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ct.gridStroke} />
          <XAxis
            dataKey="label"
            interval="preserveStartEnd"
            minTickGap={24}
            tick={{ fontSize: 11, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) =>
              v === 0 ? '0' : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`
            }
          />
          <Tooltip
            formatter={(value) => [formatCurrency(Number(value ?? 0), currency), 'Spent']}
            labelFormatter={(label, payload) => {
              const row = (
                payload?.[0] as { payload?: { date?: string; count?: number } } | undefined
              )?.payload;
              return row
                ? `${label} (${row.date}) • ${row.count ?? 0} ${
                    row.count === 1 ? 'item' : 'items'
                  }`
                : String(label ?? '');
            }}
            contentStyle={ct.tooltipStyle}
            itemStyle={ct.tooltipItemStyle}
          />
          <Area
            type="monotone"
            dataKey="total"
            stroke="#14b8a6"
            strokeWidth={2.5}
            fill="url(#rangeFlowGrad)"
            activeDot={{ r: 5, fill: '#d49a24', stroke: '#ffffff', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SpendingTrendAreaChart({
  data,
  currency,
  onSelectDate,
}: {
  data: { date: string; shortDate: string; total: number; count: number }[];
  currency: string;
  onSelectDate?: (dateIso: string) => void;
}) {
  const ct = useChartTheme();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: -2, bottom: 0 }}
          onClick={(state) => {
            const activeLabel = state?.activeLabel;
            if (activeLabel && onSelectDate) {
              const found = data.find((d) => d.shortDate === activeLabel);
              if (found) onSelectDate(found.date);
            }
          }}
        >
          <defs>
            <linearGradient id="emeraldGoldGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.38} />
              <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ct.gridStroke} />
          <XAxis
            dataKey="shortDate"
            interval="preserveStartEnd"
            minTickGap={22}
            tick={{ fontSize: 11, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) =>
              v === 0 ? '0' : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`
            }
          />
          <Tooltip
            formatter={(value) => [formatCurrency(Number(value ?? 0), currency), 'Daily Spend']}
            labelFormatter={(label, payload) => {
              const row = (
                payload?.[0] as
                  | { payload?: { date?: string; count?: number } }
                  | undefined
              )?.payload;
              return row
                ? `${label} (${row.date}) • ${row.count ?? 0} ${
                    row.count === 1 ? 'item' : 'items'
                  }`
                : String(label ?? '');
            }}
            contentStyle={ct.tooltipStyle}
            itemStyle={ct.tooltipItemStyle}
          />
          <Area
            type="monotone"
            dataKey="total"
            stroke="#14b8a6"
            strokeWidth={2.5}
            fill="url(#emeraldGoldGradient)"
            activeDot={{ r: 5, fill: '#d49a24', stroke: '#ffffff', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyCumulativeChart({
  data,
  monthlyBudget,
  currency,
}: {
  data: { day: number; date: string; label: string; total: number; cumulative: number }[];
  monthlyBudget: number;
  currency: string;
}) {
  const ct = useChartTheme();

  if (!data || data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-slate-400">
        No spending timeline recorded for this month yet.
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 12, left: -2, bottom: 0 }}>
          <defs>
            <linearGradient id="goldPaceGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#d49a24" stopOpacity={0.32} />
              <stop offset="95%" stopColor="#d49a24" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ct.gridStroke} />
          <XAxis
            dataKey="label"
            minTickGap={20}
            tick={{ fontSize: 11, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) =>
              v === 0 ? '0' : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`
            }
          />
          <Tooltip
            formatter={(value, name) => [
              formatCurrency(Number(value ?? 0), currency),
              name === 'cumulative' ? 'Cumulative Spend' : 'Day Spend',
            ]}
            contentStyle={ct.tooltipStyle}
            itemStyle={ct.tooltipItemStyle}
          />
          {monthlyBudget > 0 && (
            <ReferenceLine
              y={monthlyBudget}
              stroke="#f43f5e"
              strokeDasharray="4 4"
              label={{
                value: `Limit: ${formatCurrency(monthlyBudget, currency)}`,
                position: 'insideTopRight',
                fill: '#f43f5e',
                fontSize: 11,
                fontWeight: 600,
              }}
            />
          )}
          <Area
            type="monotone"
            dataKey="cumulative"
            stroke="#d49a24"
            strokeWidth={2.5}
            fill="url(#goldPaceGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryPieChart({
  data,
  currency,
  totalLabel,
  totalAmount,
}: {
  data: CategoryTotal[];
  currency: string;
  totalLabel?: string;
  totalAmount: number;
}) {
  const ct = useChartTheme();

  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 text-sm">
        No expenses logged for this period yet.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
      <div className="h-60 relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="total"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={88}
              paddingAngle={2.5}
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.category} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
              contentStyle={ct.tooltipStyle}
              itemStyle={ct.tooltipItemStyle}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {totalLabel || 'Total'}
          </span>
          <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
            {formatCurrency(totalAmount, currency)}
          </span>
        </div>
      </div>

      <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
        {data.map((item) => (
          <div
            key={item.category}
            className="flex items-center justify-between gap-2 text-xs py-1"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                {item.category}
              </span>
              <span className="text-[11px] text-slate-400">({item.count})</span>
            </div>
            <div className="flex items-center gap-2 shrink-0 tabular-nums">
              <span className="font-bold text-slate-900 dark:text-white">
                {formatCurrency(item.total, currency)}
              </span>
              <span className="text-[11px] font-semibold text-slate-400 w-10 text-right">
                {item.percentage.toFixed(0)}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WeeklyBarChart({
  days,
  currency,
  onSelectDate,
}: {
  days: { date: string; shortLabel: string; label: string; total: number; count: number }[];
  currency: string;
  onSelectDate?: (dateIso: string) => void;
}) {
  const ct = useChartTheme();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={days}
          margin={{ top: 10, right: 8, left: -4, bottom: 0 }}
          onClick={(state) => {
            const label = state?.activeLabel;
            if (label && onSelectDate) {
              const found = days.find((d) => d.shortLabel === label);
              if (found) onSelectDate(found.date);
            }
          }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ct.gridStroke} />
          <XAxis
            dataKey="shortLabel"
            tick={{ fontSize: 12, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) =>
              v === 0 ? '0' : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`
            }
          />
          <Tooltip
            cursor={{ fill: ct.cursorFill }}
            formatter={(value) => [formatCurrency(Number(value ?? 0), currency), 'Spent']}
            labelFormatter={(_, payload) => {
              const first = (
                payload?.[0] as { payload?: { label?: string; date?: string } } | undefined
              )?.payload;
              return first ? `${first.label ?? ''} (${first.date ?? ''})` : '';
            }}
            contentStyle={ct.tooltipStyle}
            itemStyle={ct.tooltipItemStyle}
          />
          <Bar dataKey="total" fill="#14b8a6" radius={[8, 8, 0, 0]} maxBarSize={42} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function YearlyBarChart({
  months,
  monthlyBudget,
  currency,
}: {
  months: { label: string; total: number; budget: number; count: number }[];
  monthlyBudget: number;
  currency: string;
}) {
  const ct = useChartTheme();

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={months} margin={{ top: 14, right: 12, left: -4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ct.gridStroke} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: ct.tickFill }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) =>
              v === 0 ? '0' : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`
            }
          />
          <Tooltip
            cursor={{ fill: ct.cursorFill }}
            formatter={(value) => [formatCurrency(Number(value ?? 0), currency), 'Monthly Spend']}
            contentStyle={ct.tooltipStyle}
            itemStyle={ct.tooltipItemStyle}
          />
          {monthlyBudget > 0 && (
            <ReferenceLine
              y={monthlyBudget}
              stroke="#f43f5e"
              strokeDasharray="4 4"
              label={{
                value: `Budget (${formatCurrency(monthlyBudget, currency)})`,
                position: 'insideTopRight',
                fill: '#f43f5e',
                fontSize: 11,
                fontWeight: 600,
              }}
            />
          )}
          <Bar dataKey="total" radius={[8, 8, 0, 0]} maxBarSize={36}>
            {months.map((m) => (
              <Cell
                key={m.label}
                fill={
                  monthlyBudget > 0 && m.total > monthlyBudget
                    ? '#f43f5e'
                    : '#14b8a6'
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MemberBreakdownList({
  members,
  currency,
  onSelectMember,
}: {
  members: MemberTotal[];
  currency: string;
  onSelectMember?: (userId: string) => void;
}) {
  if (!members || members.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-slate-400">
        No family members found.
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {members.map((m) => (
        <button
          key={m.user_id}
          type="button"
          onClick={() => onSelectMember?.(m.user_id)}
          className="w-full text-left group"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 ring-2 ring-white dark:ring-slate-900 shadow-sm"
                style={{ backgroundColor: m.avatar_color }}
              >
                {m.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-teal-700 dark:group-hover:text-teal-400 truncate transition">
                  {m.name}
                  <span className="ml-1.5 text-[10px] font-semibold uppercase text-gold-600 dark:text-gold-400">
                    {m.role}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {m.count} {m.count === 1 ? 'expense' : 'expenses'}
                </div>
              </div>
            </div>
            <div className="text-right tabular-nums shrink-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {formatCurrency(m.total, currency)}
              </div>
              <div className="text-[11px] text-slate-400">
                {m.percentage.toFixed(0)}%
              </div>
            </div>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, m.percentage)}%`,
                backgroundColor: m.avatar_color,
              }}
            />
          </div>
        </button>
      ))}
    </div>
  );
}
