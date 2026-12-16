import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  AUTH_COOKIE_NAME,
  signAuthToken,
  verifyAuthToken,
} from '@/lib/jwt';

export { AUTH_COOKIE_NAME, signAuthToken, verifyAuthToken };

export async function getServerSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  return verifyAuthToken(token);
}

/**
 * Validates the authenticated user from httpOnly cookie and enforces RBAC.
 * Pass `{ adminOnly: true }` for any mutation (POST/PUT/PATCH/DELETE).
 */
export async function requireAuth(request, { adminOnly = false } = {}) {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = await verifyAuthToken(token);

  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      ),
    };
  }

  if (adminOnly && session.role !== 'admin') {
    return {
      session,
      errorResponse: NextResponse.json(
        { error: 'Forbidden. Auditor role has read-only access.' },
        { status: 403 }
      ),
    };
  }

  return { session, errorResponse: null };
}
