import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { DEFAULT_MONTHLY_BUDGET } from '@/lib/constants';
import { getSessionPayload } from '@/lib/auth';
import {
  FirebasePermissionError,
  createFamilyRecord,
  generateInviteCode,
  getUsersByFamily,
  updateFamilyRecord,
  updateUserRecord,
} from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSessionPayload();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    return NextResponse.json({
      family: session.family,
      members: session.members,
      user: session.user,
    });
  } catch (error) {
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to load family.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json();
    const familyName = String(body.family_name || body.familyName || '').trim();
    const monthlyBudget = Number(
      body.monthly_budget ?? body.monthlyBudget ?? DEFAULT_MONTHLY_BUDGET
    );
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

    await createFamilyRecord({
      family_id: familyId,
      family_name: familyName,
      monthly_budget: monthlyBudget,
      currency,
      invite_code: inviteCode,
      created_at: nowIso,
    });

    await updateUserRecord(session.user.user_id, {
      family_id: familyId,
      role: 'Admin',
    });

    const updated = await getSessionPayload();
    return NextResponse.json({ authenticated: true, ...updated }, { status: 201 });
  } catch (error) {
    console.error('Create family error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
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

    if (body.updateMemberId && body.newRole) {
      const targetId = String(body.updateMemberId);
      const newRole = body.newRole === 'Admin' ? 'Admin' : 'Member';
      const familyMembers = await getUsersByFamily(familyId);
      if (targetId === session.user.user_id && newRole !== 'Admin') {
        const otherAdmin = familyMembers.find(
          (m) => m.role === 'Admin' && m.user_id !== targetId
        );
        if (!otherAdmin) {
          return NextResponse.json(
            { error: 'Assign another Family Admin before changing your own role.' },
            { status: 400 }
          );
        }
      }
      const targetExists = familyMembers.some((m) => m.user_id === targetId);
      if (targetExists) {
        await updateUserRecord(targetId, { role: newRole });
      }
    }

    if (body.removeMemberId) {
      const targetId = String(body.removeMemberId);
      if (targetId === session.user.user_id) {
        return NextResponse.json(
          { error: 'You cannot remove yourself from the workspace.' },
          { status: 400 }
        );
      }
      const familyMembers = await getUsersByFamily(familyId);
      const belongsToFamily = familyMembers.some((m) => m.user_id === targetId);
      if (!belongsToFamily) {
        return NextResponse.json(
          { error: 'Cannot modify a user outside your household.' },
          { status: 403 }
        );
      }
      await updateUserRecord(targetId, { family_id: null, role: 'Member' });
    }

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

    await updateFamilyRecord(familyId, {
      family_name: nextName,
      monthly_budget: nextBudget,
      currency: nextCurrency,
      invite_code: nextInviteCode,
    });

    const updated = await getSessionPayload();
    return NextResponse.json({ authenticated: true, ...updated });
  } catch (error) {
    console.error('Update family error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json(
      { error: 'Failed to update family settings.' },
      { status: 500 }
    );
  }
}
