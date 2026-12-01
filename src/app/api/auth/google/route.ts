import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { AVATAR_COLORS } from '@/lib/constants';
import { createSession, getSessionPayload } from '@/lib/auth';
import {
  FirebasePermissionError,
  createUserRecord,
  ensureDemoHouseholdSeeded,
  getFamilyByInviteCode,
  getUserByEmail,
  hashPassword,
} from '@/lib/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (body.demo === true) {
      await ensureDemoHouseholdSeeded();
      const allowedDemoEmails = ['demo@homeledger.app', 'omar@homeledger.app'];
      const demoEmail = String(body.demoEmail || 'demo@homeledger.app').trim().toLowerCase();
      if (!allowedDemoEmails.includes(demoEmail)) {
        return NextResponse.json(
          { error: 'Invalid demo account requested.' },
          { status: 403 }
        );
      }
      const demoUser = await getUserByEmail(demoEmail);
      if (!demoUser) {
        return NextResponse.json(
          { error: 'Demo household account not found in Firebase.' },
          { status: 404 }
        );
      }
      await createSession(demoUser.user_id);
      const payload = await getSessionPayload();
      return NextResponse.json({ authenticated: true, ...payload });
    }

    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const inviteCode = String(body.inviteCode || '').trim().toUpperCase();

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Please enter a valid Google email address.' },
        { status: 400 }
      );
    }

    let user = await getUserByEmail(email);

    if (user && user.auth_provider === 'email') {
      return NextResponse.json(
        {
          error:
            'This account is protected with a password. Please sign in using Email & Password.',
        },
        { status: 403 }
      );
    }

    if (!user) {
      const userId = `usr-${crypto.randomUUID()}`;
      const displayName =
        name ||
        email
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
      const avatarColor =
        AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
      let familyId: string | null = null;

      if (inviteCode) {
        const fam = await getFamilyByInviteCode(inviteCode);
        if (fam) familyId = fam.family_id;
      }

      const newUser = {
        user_id: userId,
        name: displayName,
        email,
        password_hash: hashPassword(crypto.randomBytes(24).toString('hex')),
        auth_provider: 'google' as const,
        role: 'Member' as const,
        family_id: familyId,
        avatar_color: avatarColor,
        created_at: new Date().toISOString(),
      };
      await createUserRecord(newUser);
      user = newUser;
    }

    await createSession(user.user_id);
    const payload = await getSessionPayload();
    return NextResponse.json({ authenticated: true, ...payload });
  } catch (error) {
    console.error('Google sign-in error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Google sign-in failed. Please try again.' },
      { status: 500 }
    );
  }
}
