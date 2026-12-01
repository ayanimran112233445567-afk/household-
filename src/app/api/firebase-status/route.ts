import { NextResponse } from 'next/server';
import { checkFirestoreHealth } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const status = await checkFirestoreHealth();
  return NextResponse.json(status);
}
