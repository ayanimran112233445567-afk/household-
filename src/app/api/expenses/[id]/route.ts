import { NextResponse } from 'next/server';
import { ALL_CATEGORIES, PAYMENT_METHODS } from '@/lib/constants';
import { getSessionPayload } from '@/lib/auth';
import { execute, queryOne } from '@/lib/db';

export async function PATCH(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const expenseId = context.params.id;
    const existing = await queryOne<{
      expense_id: string;
      family_id: string;
      user_id: string;
      created_by: string;
      transaction_type: string;
      item_name: string;
      category: string;
      amount: number;
      payment_method: string;
      expense_date: string;
      is_recurring: number;
    }>(
      'SELECT * FROM expenses WHERE expense_id = ? AND family_id = ?',
      [expenseId, session.family.family_id]
    );

    if (!existing) {
      return NextResponse.json({ error: 'Transaction not found.' }, { status: 404 });
    }

    const canModify =
      existing.user_id === session.user.user_id ||
      existing.created_by === session.user.user_id ||
      session.user.role === 'Admin';

    if (!canModify) {
      return NextResponse.json(
        { error: 'You can only edit entries that you logged or paid for.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const amount =
      body.amount !== undefined ? Number(body.amount) : Number(existing.amount);
    const itemName =
      body.item_name !== undefined
        ? String(body.item_name).trim()
        : existing.item_name;
    const transactionType =
      body.transaction_type !== undefined
        ? body.transaction_type === 'income'
          ? 'income'
          : 'expense'
        : existing.transaction_type || 'expense';
    const category =
      body.category !== undefined ? String(body.category).trim() : existing.category;
    const paymentMethod =
      body.payment_method !== undefined
        ? String(body.payment_method).trim()
        : existing.payment_method;
    const expenseDate =
      body.expense_date !== undefined
        ? String(body.expense_date).trim()
        : existing.expense_date;
    const paidByUserId =
      body.user_id !== undefined ? String(body.user_id).trim() : existing.user_id;
    const isRecurring =
      body.is_recurring !== undefined
        ? Boolean(body.is_recurring)
        : existing.is_recurring === 1;

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be greater than 0.' },
        { status: 400 }
      );
    }
    if (!itemName) {
      return NextResponse.json(
        { error: 'Title cannot be empty.' },
        { status: 400 }
      );
    }
    if (!ALL_CATEGORIES.includes(category as (typeof ALL_CATEGORIES)[number])) {
      return NextResponse.json({ error: 'Invalid category.' }, { status: 400 });
    }
    if (!PAYMENT_METHODS.includes(paymentMethod as (typeof PAYMENT_METHODS)[number])) {
      return NextResponse.json({ error: 'Invalid payment method.' }, { status: 400 });
    }

    const memberCheck = await queryOne<{ user_id: string }>(
      'SELECT user_id FROM users WHERE user_id = ? AND family_id = ?',
      [paidByUserId, session.family.family_id]
    );
    if (!memberCheck) {
      return NextResponse.json(
        { error: 'Selected member is not in this family workspace.' },
        { status: 403 }
      );
    }

    await execute(
      `UPDATE expenses
       SET user_id = ?, transaction_type = ?, item_name = ?, category = ?, amount = ?,
           payment_method = ?, expense_date = ?, is_recurring = ?, updated_at = ?
       WHERE expense_id = ? AND family_id = ?`,
      [
        paidByUserId,
        transactionType,
        itemName,
        category,
        Math.round((amount + Number.EPSILON) * 100) / 100,
        paymentMethod,
        expenseDate,
        isRecurring ? 1 : 0,
        new Date().toISOString(),
        expenseId,
        session.family.family_id,
      ]
    );

    return NextResponse.json({ success: true, expense_id: expenseId });
  } catch (error) {
    console.error('PATCH /api/expenses/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to update transaction.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: { id: string } }
) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const expenseId = context.params.id;
    const existing = await queryOne<{
      expense_id: string;
      family_id: string;
      user_id: string;
      created_by: string;
    }>(
      'SELECT expense_id, family_id, user_id, created_by FROM expenses WHERE expense_id = ? AND family_id = ?',
      [expenseId, session.family.family_id]
    );

    if (!existing) {
      return NextResponse.json({ error: 'Transaction not found.' }, { status: 404 });
    }

    const canModify =
      existing.user_id === session.user.user_id ||
      existing.created_by === session.user.user_id ||
      session.user.role === 'Admin';

    if (!canModify) {
      return NextResponse.json(
        { error: 'You can only delete entries that you logged or paid for.' },
        { status: 403 }
      );
    }

    await execute(
      'DELETE FROM expenses WHERE expense_id = ? AND family_id = ?',
      [expenseId, session.family.family_id]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/expenses/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to delete transaction.' },
      { status: 500 }
    );
  }
}
