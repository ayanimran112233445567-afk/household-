import { NextResponse } from 'next/server';
import { getSessionPayload } from '@/lib/auth';
import {
  FirebasePermissionError,
  getFamilyByInviteCode,
  updateUserRecord,
} from '@/lib/db';

export async function POST(request: Request) {
  try {
    const session = await getSessionPayload();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json();
    const inviteCode = String(body.invite_code || body.inviteCode || '')
      .trim()
      .toUpperCase();

    if (!inviteCode) {
      return NextResponse.json(
        { error: 'Please enter a family invite code.' },
        { status: 400 }
      );
    }

    const family = await getFamilyByInviteCode(inviteCode);
    if (!family) {
      return NextResponse.json(
        { error: 'No family workspace matches that invite code.' },
        { status: 404 }
      );
    }

    await updateUserRecord(session.user.user_id, {
      family_id: family.family_id,
      role: 'Member',
    });

    const updated = await getSessionPayload();
    return NextResponse.json({ authenticated: true, ...updated });
  } catch (error) {
    console.error('Join family error:', error);
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json(
      { error: 'Could not join family workspace.' },
      { status: 500 }
    );
  }
}
