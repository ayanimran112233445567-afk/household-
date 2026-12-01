import crypto from 'crypto';
import { cookies } from 'next/headers';
import {
  createSessionRecord,
  deleteSessionRecord,
  getFamilyById,
  getSessionRecord,
  getUserById,
  getUsersByFamily,
  stripPasswordHash,
} from './db';
import type { AuthSessionPayload, FamilyRecord, UserRecord } from './types';

export const SESSION_COOKIE_NAME = 'home_expense_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export async function createSession(userId: string): Promise<string> {
  const sessionId = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000);

  await createSessionRecord({
    session_id: sessionId,
    user_id: userId,
    expires_at: expires.toISOString(),
    created_at: now.toISOString(),
  });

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
    await deleteSessionRecord(token);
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

  const session = await getSessionRecord(token);
  if (!session) return null;

  if (new Date(session.expires_at).getTime() < Date.now()) {
    await deleteSessionRecord(token);
    return null;
  }

  const storedUser = await getUserById(session.user_id);
  if (!storedUser) return null;

  const user = stripPasswordHash(storedUser);
  let family: FamilyRecord | null = null;
  let members: UserRecord[] = [];

  if (user.family_id) {
    [family, members] = await Promise.all([
      getFamilyById(user.family_id),
      getUsersByFamily(user.family_id),
    ]);
  }

  return { user, family, members };
}
