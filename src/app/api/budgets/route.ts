import { NextResponse } from 'next/server';
import { getSessionPayload } from '@/lib/auth';
import {
  FirebasePermissionError,
  ensureCategoryBudgetsForUser,
  upsertCategoryBudgetsForUser,
} from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const budgets = await ensureCategoryBudgetsForUser(
      session.user.user_id,
      session.family.family_id
    );
    return NextResponse.json({ budgets });
  } catch (error) {
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to load budgets.' }, { status: 500 });
  }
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

    const budgets = await upsertCategoryBudgetsForUser(
      session.user.user_id,
      session.family.family_id,
      limits
    );
    return NextResponse.json({ budgets });
  } catch (error) {
    console.error('PUT /api/budgets error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json(
      { error: 'Failed to update category budget limits in Firebase.' },
      { status: 500 }
    );
  }
}
