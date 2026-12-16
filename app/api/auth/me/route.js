import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function GET(request) {
  const { session, errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;
  return NextResponse.json({ user: session });
}
