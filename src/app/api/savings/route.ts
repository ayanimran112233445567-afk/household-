import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSessionPayload } from '@/lib/auth';
import { execute, queryAll, queryOne } from '@/lib/db';
import type { SavingsGoalRecord } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSessionPayload();
  if (!session || !session.family) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const goals = await queryAll<SavingsGoalRecord>(
    'SELECT * FROM savings_goals WHERE family_id = ? ORDER BY created_at ASC',
    [session.family.family_id]
  );
  return NextResponse.json({ goals });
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
    const categoryTag = String(body.category_tag || 'Family Goal').trim();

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
    await execute(
      `INSERT INTO savings_goals (goal_id, family_id, title, target_amount, current_amount, target_date, category_tag, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `goal-${crypto.randomUUID()}`,
        session.family.family_id,
        title,
        Math.round(targetAmount),
        Math.round(currentAmount),
        targetDate,
        categoryTag,
        nowIso,
        nowIso,
      ]
    );

    const goals = await queryAll<SavingsGoalRecord>(
      'SELECT * FROM savings_goals WHERE family_id = ? ORDER BY created_at ASC',
      [session.family.family_id]
    );
    return NextResponse.json({ goals }, { status: 201 });
  } catch (error) {
    console.error('POST /api/savings error:', error);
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
    const existing = await queryOne<SavingsGoalRecord>(
      'SELECT * FROM savings_goals WHERE goal_id = ? AND family_id = ?',
      [goalId, session.family.family_id]
    );
    if (!existing) {
      return NextResponse.json({ error: 'Savings goal not found.' }, { status: 404 });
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

    await execute(
      `UPDATE savings_goals
       SET title = ?, target_amount = ?, current_amount = ?, updated_at = ?
       WHERE goal_id = ? AND family_id = ?`,
      [
        nextTitle,
        Math.round(nextTarget),
        Math.round(nextCurrent),
        new Date().toISOString(),
        goalId,
        session.family.family_id,
      ]
    );

    const goals = await queryAll<SavingsGoalRecord>(
      'SELECT * FROM savings_goals WHERE family_id = ? ORDER BY created_at ASC',
      [session.family.family_id]
    );
    return NextResponse.json({ goals });
  } catch (error) {
    console.error('PATCH /api/savings error:', error);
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
    await execute(
      'DELETE FROM savings_goals WHERE goal_id = ? AND family_id = ?',
      [goalId, session.family.family_id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/savings error:', error);
    return NextResponse.json({ error: 'Failed to delete goal.' }, { status: 500 });
  }
}
