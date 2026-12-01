import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { AVATAR_COLORS, DEFAULT_MONTHLY_BUDGET } from '@/lib/constants';
import { createSession, getSessionPayload } from '@/lib/auth';
import {
  FirebasePermissionError,
  createFamilyRecord,
  createUserRecord,
  generateInviteCode,
  getFamilyByInviteCode,
  getUserByEmail,
  hashPassword,
} from '@/lib/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const mode = body.mode as 'create' | 'join' | 'later' | undefined;
    const familyName = String(body.familyName || '').trim();
    const monthlyBudget = Number(body.monthlyBudget || DEFAULT_MONTHLY_BUDGET);
    const currency = String(body.currency || 'PKR').trim().toUpperCase();
    const inviteCode = String(body.inviteCode || '').trim().toUpperCase();

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: 'Please enter your full name (at least 2 characters).' },
        { status: 400 }
      );
    }
    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const existing = await getUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Try signing in instead.' },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const userId = `usr-${crypto.randomUUID()}`;
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    let familyId: string | null = null;
    let role: 'Admin' | 'Member' = 'Member';

    if (mode === 'join' || (!mode && inviteCode)) {
      if (!inviteCode) {
        return NextResponse.json(
          { error: 'Please enter a family invite code to join.' },
          { status: 400 }
        );
      }
      const fam = await getFamilyByInviteCode(inviteCode);
      if (!fam) {
        return NextResponse.json(
          { error: 'Invalid family invite code. Please check with your Family Admin.' },
          { status: 404 }
        );
      }
      familyId = fam.family_id;
      role = 'Member';
    } else if (mode === 'create' || familyName) {
      familyId = `fam-${crypto.randomUUID()}`;
      role = 'Admin';
      const newCode = generateInviteCode();
      await createFamilyRecord({
        family_id: familyId,
        family_name: familyName || `${name.split(' ')[0]}'s Household`,
        monthly_budget:
          Number.isFinite(monthlyBudget) && monthlyBudget > 0
            ? monthlyBudget
            : DEFAULT_MONTHLY_BUDGET,
        currency: currency || 'PKR',
        invite_code: newCode,
        created_at: nowIso,
      });
    }

    await createUserRecord({
      user_id: userId,
      name,
      email,
      password_hash: hashPassword(password),
      auth_provider: 'email',
      role,
      family_id: familyId,
      avatar_color: avatarColor,
      created_at: nowIso,
    });

    await createSession(userId);
    const payload = await getSessionPayload();

    return NextResponse.json({ authenticated: true, ...payload }, { status: 201 });
  } catch (error) {
    console.error('Register error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Could not create account in Firebase. Please try again.' },
      { status: 500 }
    );
  }
}
