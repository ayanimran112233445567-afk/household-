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

function hashSessionToken(rawToken: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return rawToken;
  return crypto.createHmac('sha256', secret).update(rawToken).digest('hex');
}

export async function createSession(userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const storedSessionId = hashSessionToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000);

  await createSessionRecord({
    session_id: storedSessionId,
    user_id: userId,
    expires_at: expires.toISOString(),
    created_at: now.toISOString(),
  });

  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return rawToken;
}

export async function destroySession(): Promise<void> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await deleteSessionRecord(hashSessionToken(token));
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

  const storedSessionId = hashSessionToken(token);
  const session = await getSessionRecord(storedSessionId);
  if (!session) return null;

  if (new Date(session.expires_at).getTime() < Date.now()) {
    await deleteSessionRecord(storedSessionId);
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
