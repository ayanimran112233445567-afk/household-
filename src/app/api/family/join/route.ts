import { NextResponse } from 'next/server';
import { getSessionPayload } from '@/lib/auth';
import { execute, queryOne } from '@/lib/db';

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

    const family = await queryOne<{ family_id: string; family_name: string }>(
      'SELECT family_id, family_name FROM families WHERE UPPER(invite_code) = ?',
      [inviteCode]
    );

    if (!family) {
      return NextResponse.json(
        { error: 'No family workspace matches that invite code.' },
        { status: 404 }
      );
    }

    await execute(
      `UPDATE users SET family_id = ?, role = 'Member' WHERE user_id = ?`,
      [family.family_id, session.user.user_id]
    );

    const updated = await getSessionPayload();
    return NextResponse.json({ authenticated: true, ...updated });
  } catch (error) {
    console.error('Join family error:', error);
    return NextResponse.json(
      { error: 'Could not join family workspace.' },
      { status: 500 }
    );
  }
}
