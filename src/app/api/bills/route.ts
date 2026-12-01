import { NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  getTodayISO,
  type ExpenseCategory,
  type PaymentMethod,
} from '@/lib/constants';
import { getSessionPayload } from '@/lib/auth';
import {
  FirebasePermissionError,
  createBillRecord,
  createExpenseRecord,
  deleteBillRecord,
  getBillById,
  getBillsByUser,
  updateBillRecord,
} from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    // Strictly return only the logged-in user's bill reminders
    const bills = await getBillsByUser(session.user.user_id);
    return NextResponse.json({ bills });
  } catch (error) {
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to load bills.' }, { status: 500 });
  }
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
    if (!EXPENSE_CATEGORIES.includes(category as ExpenseCategory)) {
      return NextResponse.json({ error: 'Invalid bill category.' }, { status: 400 });
    }
    if (!PAYMENT_METHODS.includes(paymentMethod as PaymentMethod)) {
      return NextResponse.json({ error: 'Invalid payment method.' }, { status: 400 });
    }

    const billId = `bill-${crypto.randomUUID()}`;
    await createBillRecord({
      bill_id: billId,
      family_id: session.family.family_id,
      title,
      category: category as ExpenseCategory,
      amount: Math.round((amount + Number.EPSILON) * 100) / 100,
      payment_method: paymentMethod as PaymentMethod,
      due_day: dueDay,
      last_paid_month: null,
      created_by: session.user.user_id,
      created_at: new Date().toISOString(),
    });

    const bills = await getBillsByUser(session.user.user_id);
    return NextResponse.json({ bills }, { status: 201 });
  } catch (error) {
    console.error('POST /api/bills error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to create bill reminder.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json();
    const billId = String(body.bill_id || '');
    const action = String(body.action || 'pay');

    const bill = await getBillById(billId);
    if (!bill) {
      return NextResponse.json({ error: 'Bill reminder not found.' }, { status: 404 });
    }
    // Strict per-user ownership check
    if (bill.created_by !== session.user.user_id) {
      return NextResponse.json(
        { error: 'Forbidden: you cannot modify another user\'s bill reminder.' },
        { status: 403 }
      );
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

      const expenseId = `exp-${crypto.randomUUID()}`;
      await createExpenseRecord({
        expense_id: expenseId,
        family_id: session.family.family_id,
        user_id: session.user.user_id,
        created_by: session.user.user_id,
        transaction_type: 'expense',
        item_name: bill.title,
        category: bill.category,
        amount: Number(bill.amount),
        payment_method: bill.payment_method,
        expense_date: todayIso,
        is_recurring: 0,
        recurring_parent_id: null,
        recurring_month: null,
        created_at: nowIso,
        updated_at: nowIso,
      });

      await updateBillRecord(billId, { last_paid_month: monthKey });

      return NextResponse.json({ success: true, loggedExpenseId: expenseId });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (error) {
    console.error('PATCH /api/bills error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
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
    const bill = await getBillById(billId);
    if (!bill) {
      return NextResponse.json({ error: 'Bill reminder not found.' }, { status: 404 });
    }
    // Strict per-user ownership check
    if (bill.created_by !== session.user.user_id) {
      return NextResponse.json(
        { error: 'Forbidden: you cannot delete another user\'s bill reminder.' },
        { status: 403 }
      );
    }
    await deleteBillRecord(billId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/bills error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to delete bill.' }, { status: 500 });
  }
}
