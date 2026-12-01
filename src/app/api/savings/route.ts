import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSessionPayload } from '@/lib/auth';
import {
  FirebasePermissionError,
  createSavingsGoalRecord,
  deleteSavingsGoalRecord,
  getSavingsGoalById,
  getSavingsGoalsByUser,
  updateSavingsGoalRecord,
} from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    // Strictly return only the logged-in user's savings goals
    const goals = await getSavingsGoalsByUser(session.user.user_id);
    return NextResponse.json({ goals });
  } catch (error) {
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to load savings goals.' }, { status: 500 });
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
    const targetAmount = Number(body.target_amount);
    const currentAmount = Math.max(0, Number(body.current_amount || 0));
    const targetDate = body.target_date ? String(body.target_date).trim() : null;
    const categoryTag = String(body.category_tag || 'Personal Goal').trim();

    if (!title) {
      return NextResponse.json({ error: 'Goal title is required.' }, { status: 400 });
    }
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      return NextResponse.json(
        { error: 'Target amount must be greater than 0.' },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    await createSavingsGoalRecord({
      goal_id: `goal-${crypto.randomUUID()}`,
      family_id: session.family.family_id,
      user_id: session.user.user_id,
      title,
      target_amount: Math.round(targetAmount),
      current_amount: Math.round(currentAmount),
      target_date: targetDate,
      category_tag: categoryTag,
      created_at: nowIso,
      updated_at: nowIso,
    });

    const goals = await getSavingsGoalsByUser(session.user.user_id);
    return NextResponse.json({ goals }, { status: 201 });
  } catch (error) {
    console.error('POST /api/savings error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to create savings goal.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json();
    const goalId = String(body.goal_id || '');
    const existing = await getSavingsGoalById(goalId);
    if (!existing) {
      return NextResponse.json({ error: 'Savings goal not found.' }, { status: 404 });
    }
    // Strict per-user ownership check
    if (existing.user_id !== session.user.user_id) {
      return NextResponse.json(
        { error: 'Forbidden: you cannot modify another user\'s savings goal.' },
        { status: 403 }
      );
    }

    let nextCurrent = Number(existing.current_amount);
    if (body.add_amount !== undefined) {
      const add = Number(body.add_amount);
      if (!Number.isFinite(add)) {
        return NextResponse.json({ error: 'Invalid amount.' }, { status: 400 });
      }
      nextCurrent = Math.max(0, nextCurrent + add);
    } else if (body.current_amount !== undefined) {
      nextCurrent = Math.max(0, Number(body.current_amount));
    }

    const nextTarget =
      body.target_amount !== undefined
        ? Math.max(1, Number(body.target_amount))
        : Number(existing.target_amount);
    const nextTitle =
      body.title !== undefined ? String(body.title).trim() : existing.title;

    await updateSavingsGoalRecord(goalId, {
      title: nextTitle,
      target_amount: Math.round(nextTarget),
      current_amount: Math.round(nextCurrent),
      updated_at: new Date().toISOString(),
    });

    const goals = await getSavingsGoalsByUser(session.user.user_id);
    return NextResponse.json({ goals });
  } catch (error) {
    console.error('PATCH /api/savings error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to update savings goal.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const goalId = searchParams.get('goal_id') || '';
    if (!goalId) {
      return NextResponse.json({ error: 'goal_id is required.' }, { status: 400 });
    }
    const existing = await getSavingsGoalById(goalId);
    if (!existing) {
      return NextResponse.json({ error: 'Savings goal not found.' }, { status: 404 });
    }
    // Strict per-user ownership check
    if (existing.user_id !== session.user.user_id) {
      return NextResponse.json(
        { error: 'Forbidden: you cannot delete another user\'s savings goal.' },
        { status: 403 }
      );
    }
    await deleteSavingsGoalRecord(goalId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/savings error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to delete goal.' }, { status: 500 });
  }
}
