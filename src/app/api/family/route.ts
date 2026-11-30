import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSessionPayload } from '@/lib/auth';
import { execute, generateInviteCode, queryOne } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  return NextResponse.json({
    family: session.family,
    members: session.members,
    user: session.user,
  });
}

export async function POST(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json();
    const familyName = String(body.family_name || body.familyName || '').trim();
    const monthlyBudget = Number(body.monthly_budget ?? body.monthlyBudget ?? 150000);
    const currency = String(body.currency || 'PKR').trim().toUpperCase();

    if (!familyName || familyName.length < 2) {
      return NextResponse.json(
        { error: 'Please provide a household name (at least 2 characters).' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(monthlyBudget) || monthlyBudget <= 0) {
      return NextResponse.json(
        { error: 'Monthly budget must be a positive number.' },
        { status: 400 }
      );
    }

    const familyId = `fam-${crypto.randomUUID()}`;
    const inviteCode = generateInviteCode();
    const nowIso = new Date().toISOString();

    await execute(
      `INSERT INTO families (family_id, family_name, monthly_budget, currency, invite_code, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [familyId, familyName, monthlyBudget, currency, inviteCode, nowIso]
    );

    await execute(
      `UPDATE users SET family_id = ?, role = 'Admin' WHERE user_id = ?`,
      [familyId, session.user.user_id]
    );

    const updated = await getSessionPayload();
    return NextResponse.json({ authenticated: true, ...updated }, { status: 201 });
  } catch (error) {
    console.error('Create family error:', error);
    return NextResponse.json(
      { error: 'Failed to create family workspace.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session || !session.family) {
      return NextResponse.json(
        { error: 'You must belong to a family workspace.' },
        { status: 401 }
      );
    }

    if (session.user.role !== 'Admin') {
      return NextResponse.json(
        { error: 'Only the Family Admin can update household settings.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const familyId = session.family.family_id;

    // Optional member role update
    if (body.updateMemberId && body.newRole) {
      const targetId = String(body.updateMemberId);
      const newRole = body.newRole === 'Admin' ? 'Admin' : 'Member';
      if (targetId === session.user.user_id && newRole !== 'Admin') {
        const otherAdmin = await queryOne<{ user_id: string }>(
          `SELECT user_id FROM users WHERE family_id = ? AND role = 'Admin' AND user_id != ?`,
          [familyId, targetId]
        );
        if (!otherAdmin) {
          return NextResponse.json(
            { error: 'Assign another Family Admin before changing your own role.' },
            { status: 400 }
          );
        }
      }
      await execute(
        'UPDATE users SET role = ? WHERE user_id = ? AND family_id = ?',
        [newRole, targetId, familyId]
      );
    }

    // Optional member removal
    if (body.removeMemberId) {
      const targetId = String(body.removeMemberId);
      if (targetId === session.user.user_id) {
        return NextResponse.json(
          { error: 'You cannot remove yourself from the workspace.' },
          { status: 400 }
        );
      }
      await execute(
        `UPDATE users SET family_id = NULL, role = 'Member' WHERE user_id = ? AND family_id = ?`,
        [targetId, familyId]
      );
    }

    // Family profile updates
    const nextName =
      body.family_name !== undefined
        ? String(body.family_name).trim()
        : session.family.family_name;
    const nextBudget =
      body.monthly_budget !== undefined
        ? Number(body.monthly_budget)
        : session.family.monthly_budget;
    const nextCurrency =
      body.currency !== undefined
        ? String(body.currency).trim().toUpperCase()
        : session.family.currency;
    const nextInviteCode = body.regenerateInviteCode
      ? generateInviteCode()
      : session.family.invite_code;

    if (!nextName || nextName.length < 2) {
      return NextResponse.json(
        { error: 'Family name must be at least 2 characters.' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(nextBudget) || nextBudget <= 0) {
      return NextResponse.json(
        { error: 'Monthly budget must be a positive number.' },
        { status: 400 }
      );
    }

    await execute(
      `UPDATE families
       SET family_name = ?, monthly_budget = ?, currency = ?, invite_code = ?
       WHERE family_id = ?`,
      [nextName, nextBudget, nextCurrency, nextInviteCode, familyId]
    );

    const updated = await getSessionPayload();
    return NextResponse.json({ authenticated: true, ...updated });
  } catch (error) {
    console.error('Update family error:', error);
    return NextResponse.json(
      { error: 'Failed to update family settings.' },
      { status: 500 }
    );
  }
}
