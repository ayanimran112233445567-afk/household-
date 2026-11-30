import crypto from 'crypto';
import { cookies } from 'next/headers';
import { execute, queryAll, queryOne } from './db';
import type { AuthSessionPayload, FamilyRecord, UserRecord } from './types';

export const SESSION_COOKIE_NAME = 'home_expense_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export async function createSession(userId: string): Promise<string> {
  const sessionId = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000);

  await execute(
    `INSERT INTO sessions (session_id, user_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`,
    [sessionId, userId, expires.toISOString(), now.toISOString()]
  );

  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return sessionId;
}

export async function destroySession(): Promise<void> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await execute('DELETE FROM sessions WHERE session_id = ?', [token]);
  }
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function getSessionPayload(): Promise<AuthSessionPayload | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await queryOne<{ user_id: string; expires_at: string }>(
    'SELECT user_id, expires_at FROM sessions WHERE session_id = ?',
    [token]
  );

  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    await execute('DELETE FROM sessions WHERE session_id = ?', [token]);
    return null;
  }

  const user = await queryOne<UserRecord>(
    `SELECT user_id, name, email, auth_provider, role, family_id, avatar_color, created_at
     FROM users WHERE user_id = ?`,
    [session.user_id]
  );

  if (!user) return null;

  let family: FamilyRecord | null = null;
  let members: UserRecord[] = [];

  if (user.family_id) {
    family = await queryOne<FamilyRecord>(
      `SELECT family_id, family_name, monthly_budget, currency, invite_code, created_at
       FROM families WHERE family_id = ?`,
      [user.family_id]
    );
    members = await queryAll<UserRecord>(
      `SELECT user_id, name, email, auth_provider, role, family_id, avatar_color, created_at
       FROM users WHERE family_id = ? ORDER BY CASE WHEN role = 'Admin' THEN 0 ELSE 1 END, name ASC`,
      [user.family_id]
    );
  }

  return { user, family, members };
}
