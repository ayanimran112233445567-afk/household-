import { NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  getTodayISO,
} from '@/lib/constants';
import { getSessionPayload } from '@/lib/auth';
import {
  execute,
  queryAll,
  queryOne,
  syncRecurringExpensesForFamily,
} from '@/lib/db';
import { computeAnalyticsSummary } from '@/lib/analytics';
import type { ExpenseWithUser } from '@/lib/types';

export const dynamic = 'force-dynamic';

const BASE_EXPENSE_SELECT = `
  SELECT
    e.expense_id,
    e.family_id,
    e.user_id,
    e.created_by,
    e.item_name,
    e.category,
    e.amount,
    e.payment_method,
    e.expense_date,
    e.is_recurring,
    e.recurring_parent_id,
    e.recurring_month,
    e.created_at,
    e.updated_at,
    COALESCE(u.name, 'Former Member') AS paid_by_name,
    COALESCE(u.avatar_color, '#64748b') AS paid_by_color,
    COALESCE(cu.name, 'Former Member') AS created_by_name
  FROM expenses e
  LEFT JOIN users u ON e.user_id = u.user_id
  LEFT JOIN users cu ON e.created_by = cu.user_id
`;

export async function GET(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    if (!session.family) {
      return NextResponse.json(
        { error: 'Please create or join a family workspace first.' },
        { status: 400 }
      );
    }

    const familyId = session.family.family_id;

    // Ensure recurring monthly expenses are up-to-date
    await syncRecurringExpensesForFamily(familyId);

    const { searchParams } = new URL(request.url);
    const memberId = searchParams.get('memberId') || '';
    const category = searchParams.get('category') || '';
    const paymentMethod = searchParams.get('paymentMethod') || '';
    const startDate = searchParams.get('startDate') || '';
    const endDate = searchParams.get('endDate') || '';
    const search = (searchParams.get('search') || '').trim().toLowerCase();
    const recurringOnly = searchParams.get('recurringOnly') === 'true';

    const selectedDate = searchParams.get('selectedDate') || undefined;
    const selectedWeekDate = searchParams.get('selectedWeekDate') || undefined;
    const selectedMonth = searchParams.get('selectedMonth') || undefined;
    const selectedYearParam = searchParams.get('selectedYear');
    const selectedYear = selectedYearParam ? Number(selectedYearParam) : undefined;
    const rangePreset = searchParams.get('rangePreset') || undefined;
    const rangeStart = searchParams.get('rangeStart') || undefined;
    const rangeEnd = searchParams.get('rangeEnd') || undefined;

    // Fetch all expenses strictly scoped to this family_id
    const allExpenses = await queryAll<ExpenseWithUser>(
      `${BASE_EXPENSE_SELECT}
       WHERE e.family_id = ?
       ORDER BY e.expense_date DESC, e.created_at DESC`,
      [familyId]
    );

    // Compute live daily/weekly/monthly/yearly + financial range aggregations
    const summary = computeAnalyticsSummary({
      allExpenses,
      family: session.family,
      members: session.members,
      selectedDate,
      selectedWeekDate,
      selectedMonth,
      selectedYear,
      rangePreset,
      rangeStart,
      rangeEnd,
    });

    // Apply user filters for the expense table
    const filtered = allExpenses.filter((e) => {
      if (memberId && e.user_id !== memberId) return false;
      if (category && e.category !== category) return false;
      if (paymentMethod && e.payment_method !== paymentMethod) return false;
      if (startDate && e.expense_date < startDate) return false;
      if (endDate && e.expense_date > endDate) return false;
      if (recurringOnly && e.is_recurring !== 1) return false;
      if (
        search &&
        !e.item_name.toLowerCase().includes(search) &&
        !e.category.toLowerCase().includes(search) &&
        !e.paid_by_name.toLowerCase().includes(search)
      ) {
        return false;
      }
      return true;
    });

    const filteredTotal =
      Math.round(
        (filtered.reduce((s, e) => s + Number(e.amount || 0), 0) + Number.EPSILON) *
          100
      ) / 100;

    return NextResponse.json({
      expenses: filtered,
      filteredTotal,
      totalCount: allExpenses.length,
      summary,
      family: session.family,
      members: session.members,
    });
  } catch (error) {
    console.error('GET /api/expenses error:', error);
    return NextResponse.json(
      { error: 'Failed to load expenses.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    if (!session.family) {
      return NextResponse.json(
        { error: 'Join or create a family workspace before logging expenses.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const amount = Number(body.amount);
    const itemName = String(body.item_name || '').trim();
    const category = String(body.category || 'Other').trim();
    const paymentMethod = String(body.payment_method || 'Cash').trim();
    const expenseDate = String(body.expense_date || getTodayISO()).trim();
    const paidByUserId = String(body.user_id || session.user.user_id).trim();
    const isRecurring = Boolean(body.is_recurring);

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be greater than 0.' },
        { status: 400 }
      );
    }

    if (!itemName) {
      return NextResponse.json(
        { error: 'Please enter a short item name or note.' },
        { status: 400 }
      );
    }

    if (!EXPENSE_CATEGORIES.includes(category as (typeof EXPENSE_CATEGORIES)[number])) {
      return NextResponse.json({ error: 'Invalid expense category.' }, { status: 400 });
    }

    if (!PAYMENT_METHODS.includes(paymentMethod as (typeof PAYMENT_METHODS)[number])) {
      return NextResponse.json({ error: 'Invalid payment method.' }, { status: 400 });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) {
      return NextResponse.json(
        { error: 'Expense date must be in YYYY-MM-DD format.' },
        { status: 400 }
      );
    }

    // Security check: ensure paidByUserId belongs to the same family_id
    const memberCheck = await queryOne<{ user_id: string }>(
      'SELECT user_id FROM users WHERE user_id = ? AND family_id = ?',
      [paidByUserId, session.family.family_id]
    );
    if (!memberCheck) {
      return NextResponse.json(
        { error: 'Selected family member does not belong to your household.' },
        { status: 403 }
      );
    }

    const expenseId = `exp-${crypto.randomUUID()}`;
    const nowIso = new Date().toISOString();

    await execute(
      `INSERT INTO expenses (
        expense_id, family_id, user_id, created_by, item_name, category,
        amount, payment_method, expense_date, is_recurring,
        recurring_parent_id, recurring_month, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        expenseId,
        session.family.family_id,
        paidByUserId,
        session.user.user_id,
        itemName,
        category,
        Math.round((amount + Number.EPSILON) * 100) / 100,
        paymentMethod,
        expenseDate,
        isRecurring ? 1 : 0,
        null,
        isRecurring ? expenseDate.slice(0, 7) : null,
        nowIso,
        nowIso,
      ]
    );

    if (isRecurring) {
      await syncRecurringExpensesForFamily(session.family.family_id);
    }

    const created = await queryOne<ExpenseWithUser>(
      `${BASE_EXPENSE_SELECT} WHERE e.expense_id = ? AND e.family_id = ?`,
      [expenseId, session.family.family_id]
    );

    return NextResponse.json({ expense: created }, { status: 201 });
  } catch (error) {
    console.error('POST /api/expenses error:', error);
    return NextResponse.json(
      { error: 'Failed to save expense.' },
      { status: 500 }
    );
  }
}
