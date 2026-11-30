import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { AVATAR_COLORS } from '@/lib/constants';
import { createSession, getSessionPayload } from '@/lib/auth';
import { execute, generateInviteCode, hashPassword, queryOne } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const mode = body.mode as 'create' | 'join' | 'later' | undefined;
    const familyName = String(body.familyName || '').trim();
    const monthlyBudget = Number(body.monthlyBudget || 150000);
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

    const existing = await queryOne<{ user_id: string }>(
      'SELECT user_id FROM users WHERE email = ?',
      [email]
    );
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
      const fam = await queryOne<{ family_id: string }>(
        'SELECT family_id FROM families WHERE UPPER(invite_code) = ?',
        [inviteCode]
      );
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
      await execute(
        `INSERT INTO families (family_id, family_name, monthly_budget, currency, invite_code, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          familyId,
          familyName || `${name.split(' ')[0]}'s Household`,
          Number.isFinite(monthlyBudget) && monthlyBudget > 0 ? monthlyBudget : 150000,
          currency || 'PKR',
          newCode,
          nowIso,
        ]
      );
    }

    await execute(
      `INSERT INTO users (user_id, name, email, password_hash, auth_provider, role, family_id, avatar_color, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        name,
        email,
        hashPassword(password),
        'email',
        role,
        familyId,
        avatarColor,
        nowIso,
      ]
    );

    await createSession(userId);
    const payload = await getSessionPayload();

    return NextResponse.json({ authenticated: true, ...payload }, { status: 201 });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json(
      { error: 'Could not create account. Please try again.' },
      { status: 500 }
    );
  }
}
