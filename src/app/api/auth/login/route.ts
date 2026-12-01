import { NextResponse } from 'next/server';
import { createSession, getSessionPayload } from '@/lib/auth';
import {
  FirebasePermissionError,
  ensureDemoHouseholdSeeded,
  getUserByEmail,
  verifyPassword,
} from '@/lib/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    if (email.endsWith('@homeledger.app')) {
      await ensureDemoHouseholdSeeded();
    }

    const user = await getUserByEmail(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    await createSession(user.user_id);
    const payload = await getSessionPayload();
    return NextResponse.json({ authenticated: true, ...payload });
  } catch (error) {
    console.error('Login error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Sign-in failed. Please try again.' },
      { status: 500 }
    );
  }
}
