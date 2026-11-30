import { NextResponse } from 'next/server';
import { getSessionPayload } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const payload = await getSessionPayload();
    if (!payload) {
      return NextResponse.json({
        authenticated: false,
        user: null,
        family: null,
        members: [],
      });
    }
    return NextResponse.json({ authenticated: true, ...payload });
  } catch (error) {
    console.error('Auth me error:', error);
    return NextResponse.json(
      { error: 'Failed to check session.' },
      { status: 500 }
    );
  }
}
