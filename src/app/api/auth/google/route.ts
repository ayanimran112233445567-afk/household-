import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { AVATAR_COLORS } from '@/lib/constants';
import { createSession, getSessionPayload } from '@/lib/auth';
import { execute, hashPassword, queryOne } from '@/lib/db';

/**
 * Local one-click Google Sign-In & Demo Household quick login.
 * Works out-of-the-box with zero external API keys while modeling the exact
 * Google OAuth account linking behavior specified in SRS 2.1.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (body.demo === true) {
      const demoEmail = String(body.demoEmail || 'demo@homeledger.app').toLowerCase();
      const demoUser = await queryOne<{ user_id: string }>(
        'SELECT user_id FROM users WHERE email = ?',
        [demoEmail]
      );
      if (!demoUser) {
        return NextResponse.json(
          { error: 'Demo household account not found.' },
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

    let user = await queryOne<{ user_id: string; family_id: string | null }>(
      'SELECT user_id, family_id FROM users WHERE email = ?',
      [email]
    );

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
        const fam = await queryOne<{ family_id: string }>(
          'SELECT family_id FROM families WHERE UPPER(invite_code) = ?',
          [inviteCode]
        );
        if (fam) familyId = fam.family_id;
      }

      await execute(
        `INSERT INTO users (user_id, name, email, password_hash, auth_provider, role, family_id, avatar_color, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          displayName,
          email,
          hashPassword(crypto.randomBytes(24).toString('hex')),
          'google',
          'Member',
          familyId,
          avatarColor,
          new Date().toISOString(),
        ]
      );
      user = { user_id: userId, family_id: familyId };
    }

    await createSession(user.user_id);
    const payload = await getSessionPayload();
    return NextResponse.json({ authenticated: true, ...payload });
  } catch (error) {
    console.error('Google sign-in error:', error);
    return NextResponse.json(
      { error: 'Google sign-in failed. Please try again.' },
      { status: 500 }
    );
  }
}
