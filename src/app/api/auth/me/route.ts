import { NextResponse } from 'next/server';
import { getSessionPayload } from '@/lib/auth';
import { FirebasePermissionError } from '@/lib/db';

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
    if (error instanceof FirebasePermissionError) {
      return NextResponse.json(
        {
          authenticated: false,
          user: null,
          family: null,
          members: [],
          firebasePermissionDenied: true,
          error: error.message,
        },
        { status: 200 }
      );
    }
    return NextResponse.json(
      { error: 'Failed to check session.' },
      { status: 500 }
    );
  }
}
