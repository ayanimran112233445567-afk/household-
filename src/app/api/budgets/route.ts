import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { EXPENSE_CATEGORIES } from '@/lib/constants';
import { getSessionPayload } from '@/lib/auth';
import { ensureCategoryBudgetsForFamily, execute, queryAll } from '@/lib/db';
import type { CategoryBudgetRecord } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSessionPayload();
  if (!session || !session.family) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  await ensureCategoryBudgetsForFamily(session.family.family_id);
  const budgets = await queryAll<CategoryBudgetRecord>(
    'SELECT * FROM category_budgets WHERE family_id = ? ORDER BY category ASC',
    [session.family.family_id]
  );
  return NextResponse.json({ budgets });
}

export async function PUT(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json();
    const limits = body.limits as Record<string, number> | undefined;
    if (!limits || typeof limits !== 'object') {
      return NextResponse.json(
        { error: 'Provide a limits object mapping category to monthly limit.' },
        { status: 400 }
      );
    }

    const familyId = session.family.family_id;
    const nowIso = new Date().toISOString();

    for (const cat of EXPENSE_CATEGORIES) {
      if (limits[cat] === undefined) continue;
      const val = Number(limits[cat]);
      if (!Number.isFinite(val) || val < 0) continue;

      await execute(
        `INSERT INTO category_budgets (budget_id, family_id, category, monthly_limit, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(family_id, category) DO UPDATE SET monthly_limit = excluded.monthly_limit, updated_at = excluded.updated_at`,
        [`cb-${crypto.randomUUID()}`, familyId, cat, Math.round(val), nowIso]
      );
    }

    const budgets = await queryAll<CategoryBudgetRecord>(
      'SELECT * FROM category_budgets WHERE family_id = ? ORDER BY category ASC',
      [familyId]
    );
    return NextResponse.json({ budgets });
  } catch (error) {
    console.error('PUT /api/budgets error:', error);
    return NextResponse.json(
      { error: 'Failed to update category budget limits.' },
      { status: 500 }
    );
  }
}
