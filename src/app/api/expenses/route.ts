import { NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  ALL_CATEGORIES,
  PAYMENT_METHODS,
  getTodayISO,
} from '@/lib/constants';
import { getSessionPayload } from '@/lib/auth';
import {
  FirebasePermissionError,
  createExpenseRecord,
  ensureCategoryBudgetsForFamily,
  getBillsByFamily,
  getExpensesByFamily,
  getSavingsGoalsByFamily,
  syncRecurringExpensesForFamily,
} from '@/lib/db';
import { computeAnalyticsSummary } from '@/lib/analytics';
import type { ExpenseRecord } from '@/lib/types';

export const dynamic = 'force-dynamic';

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

    await syncRecurringExpensesForFamily(familyId);

    const { searchParams } = new URL(request.url);
    const memberId = searchParams.get('memberId') || '';
    const category = searchParams.get('category') || '';
    const paymentMethod = searchParams.get('paymentMethod') || '';
    const transactionType = searchParams.get('transactionType') || '';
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

    const [allExpenses, categoryBudgets, bills, savingsGoals] = await Promise.all([
      getExpensesByFamily(familyId, session.members),
      ensureCategoryBudgetsForFamily(familyId),
      getBillsByFamily(familyId),
      getSavingsGoalsByFamily(familyId),
    ]);

    const summary = computeAnalyticsSummary({
      allExpenses,
      family: session.family,
      members: session.members,
      categoryBudgets,
      savingsGoals,
      selectedDate,
      selectedWeekDate,
      selectedMonth,
      selectedYear,
      rangePreset,
      rangeStart,
      rangeEnd,
    });

    const filtered = allExpenses.filter((e) => {
      if (memberId && e.user_id !== memberId) return false;
      if (category && e.category !== category) return false;
      if (paymentMethod && e.payment_method !== paymentMethod) return false;
      if (transactionType && e.transaction_type !== transactionType) return false;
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

    const filteredExpenseTotal =
      Math.round(
        (filtered
          .filter((e) => e.transaction_type !== 'income')
          .reduce((s, e) => s + Number(e.amount || 0), 0) +
          Number.EPSILON) *
          100
      ) / 100;

    const filteredIncomeTotal =
      Math.round(
        (filtered
          .filter((e) => e.transaction_type === 'income')
          .reduce((s, e) => s + Number(e.amount || 0), 0) +
          Number.EPSILON) *
          100
      ) / 100;

    return NextResponse.json({
      expenses: filtered,
      filteredTotal: filteredExpenseTotal,
      filteredIncomeTotal,
      totalCount: allExpenses.length,
      summary,
      bills,
      savingsGoals,
      family: session.family,
      members: session.members,
    });
  } catch (error) {
    console.error('GET /api/expenses error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json(
      { error: 'Failed to load transactions from Firebase.' },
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
        { error: 'Join or create a family workspace before logging transactions.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const amount = Number(body.amount);
    const itemName = String(body.item_name || '').trim();
    const transactionType = body.transaction_type === 'income' ? 'income' : 'expense';
    const category = String(
      body.category || (transactionType === 'income' ? 'Salary' : 'Miscellaneous')
    ).trim();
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
        { error: 'Please enter a title or short description.' },
        { status: 400 }
      );
    }

    if (!ALL_CATEGORIES.includes(category as (typeof ALL_CATEGORIES)[number])) {
      return NextResponse.json({ error: 'Invalid category selected.' }, { status: 400 });
    }

    if (!PAYMENT_METHODS.includes(paymentMethod as (typeof PAYMENT_METHODS)[number])) {
      return NextResponse.json({ error: 'Invalid payment method.' }, { status: 400 });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) {
      return NextResponse.json(
        { error: 'Date must be in YYYY-MM-DD format.' },
        { status: 400 }
      );
    }

    const memberCheck = session.members.find((m) => m.user_id === paidByUserId);
    if (!memberCheck) {
      return NextResponse.json(
        { error: 'Selected family member does not belong to your household.' },
        { status: 403 }
      );
    }

    const expenseId = `exp-${crypto.randomUUID()}`;
    const nowIso = new Date().toISOString();

    const record: ExpenseRecord = {
      expense_id: expenseId,
      family_id: session.family.family_id,
      user_id: paidByUserId,
      created_by: session.user.user_id,
      transaction_type: transactionType,
      item_name: itemName,
      category: category as ExpenseRecord['category'],
      amount: Math.round((amount + Number.EPSILON) * 100) / 100,
      payment_method: paymentMethod as ExpenseRecord['payment_method'],
      expense_date: expenseDate,
      is_recurring: isRecurring ? 1 : 0,
      recurring_parent_id: null,
      recurring_month: isRecurring ? expenseDate.slice(0, 7) : null,
      created_at: nowIso,
      updated_at: nowIso,
    };

    await createExpenseRecord(record);

    if (isRecurring) {
      await syncRecurringExpensesForFamily(session.family.family_id);
    }

    return NextResponse.json(
      {
        expense: {
          ...record,
          paid_by_name: memberCheck.name,
          paid_by_color: memberCheck.avatar_color,
          created_by_name: session.user.name,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/expenses error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json(
      { error: 'Failed to save transaction to Firebase.' },
      { status: 500 }
    );
  }
}
