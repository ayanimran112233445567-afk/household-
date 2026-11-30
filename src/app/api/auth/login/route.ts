import { NextResponse } from 'next/server';
import { createSession, getSessionPayload } from '@/lib/auth';
import { queryOne, verifyPassword } from '@/lib/db';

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

    const user = await queryOne<{
      user_id: string;
      password_hash: string;
      auth_provider: string;
    }>(
      'SELECT user_id, password_hash, auth_provider FROM users WHERE email = ?',
      [email]
    );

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
    return NextResponse.json(
      { error: 'Sign-in failed. Please try again.' },
      { status: 500 }
    );
  }
}
