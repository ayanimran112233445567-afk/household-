import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, getTodayISO } from '@/lib/constants';
import { getSessionPayload } from '@/lib/auth';
import { execute, queryAll, queryOne } from '@/lib/db';
import type { BillReminderRecord } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSessionPayload();
  if (!session || !session.family) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const bills = await queryAll<BillReminderRecord>(
    'SELECT * FROM bill_reminders WHERE family_id = ? ORDER BY due_day ASC, title ASC',
    [session.family.family_id]
  );
  return NextResponse.json({ bills });
}

export async function POST(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json();
    const title = String(body.title || '').trim();
    const category = String(body.category || 'Utility Bills').trim();
    const amount = Number(body.amount);
    const paymentMethod = String(body.payment_method || 'JazzCash/EasyPaisa').trim();
    const dueDay = Math.max(1, Math.min(28, Math.round(Number(body.due_day || 5))));

    if (!title) {
      return NextResponse.json({ error: 'Bill title is required.' }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Bill amount must be greater than 0.' }, { status: 400 });
    }
    if (!EXPENSE_CATEGORIES.includes(category as (typeof EXPENSE_CATEGORIES)[number])) {
      return NextResponse.json({ error: 'Invalid bill category.' }, { status: 400 });
    }
    if (!PAYMENT_METHODS.includes(paymentMethod as (typeof PAYMENT_METHODS)[number])) {
      return NextResponse.json({ error: 'Invalid payment method.' }, { status: 400 });
    }

    const billId = `bill-${crypto.randomUUID()}`;
    await execute(
      `INSERT INTO bill_reminders (bill_id, family_id, title, category, amount, payment_method, due_day, last_paid_month, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        billId,
        session.family.family_id,
        title,
        category,
        Math.round((amount + Number.EPSILON) * 100) / 100,
        paymentMethod,
        dueDay,
        null,
        session.user.user_id,
        new Date().toISOString(),
      ]
    );

    const bills = await queryAll<BillReminderRecord>(
      'SELECT * FROM bill_reminders WHERE family_id = ? ORDER BY due_day ASC, title ASC',
      [session.family.family_id]
    );
    return NextResponse.json({ bills }, { status: 201 });
  } catch (error) {
    console.error('POST /api/bills error:', error);
    return NextResponse.json({ error: 'Failed to create bill reminder.' }, { status: 500 });
  }
}

/**
 * Mark an upcoming bill as paid: automatically logs a real expense transaction for today
 * and marks `last_paid_month` so it shows as Paid for the current month.
 */
export async function PATCH(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json();
    const billId = String(body.bill_id || '');
    const action = String(body.action || 'pay');

    const bill = await queryOne<BillReminderRecord>(
      'SELECT * FROM bill_reminders WHERE bill_id = ? AND family_id = ?',
      [billId, session.family.family_id]
    );
    if (!bill) {
      return NextResponse.json({ error: 'Bill reminder not found.' }, { status: 404 });
    }

    if (action === 'pay') {
      const todayIso = getTodayISO();
      const monthKey = todayIso.slice(0, 7);
      const nowIso = new Date().toISOString();

      if (bill.last_paid_month === monthKey) {
        return NextResponse.json(
          { error: 'This bill is already marked as paid for this month.' },
          { status: 400 }
        );
      }

      // Automatically log as an Expense transaction!
      const expenseId = `exp-${crypto.randomUUID()}`;
      await execute(
        `INSERT INTO expenses (
          expense_id, family_id, user_id, created_by, transaction_type, item_name, category,
          amount, payment_method, expense_date, is_recurring,
          recurring_parent_id, recurring_month, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'expense', ?, ?, ?, ?, ?, 0, NULL, NULL, ?, ?)`,
        [
          expenseId,
          session.family.family_id,
          session.user.user_id,
          session.user.user_id,
          bill.title,
          bill.category,
          bill.amount,
          bill.payment_method,
          todayIso,
          nowIso,
          nowIso,
        ]
      );

      await execute(
        'UPDATE bill_reminders SET last_paid_month = ? WHERE bill_id = ? AND family_id = ?',
        [monthKey, billId, session.family.family_id]
      );

      return NextResponse.json({ success: true, loggedExpenseId: expenseId });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (error) {
    console.error('PATCH /api/bills error:', error);
    return NextResponse.json({ error: 'Failed to mark bill as paid.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const billId = searchParams.get('bill_id') || '';
    if (!billId) {
      return NextResponse.json({ error: 'bill_id is required.' }, { status: 400 });
    }
    await execute(
      'DELETE FROM bill_reminders WHERE bill_id = ? AND family_id = ?',
      [billId, session.family.family_id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/bills error:', error);
    return NextResponse.json({ error: 'Failed to delete bill.' }, { status: 500 });
  }
}
