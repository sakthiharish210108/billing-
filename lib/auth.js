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
 * - `adminOnly: true` restricts to `admin`
 * - `roles: ['admin', 'user']` allows any listed role
 */
export async function requireAuth(request, { adminOnly = false, roles = null } = {}) {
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

  const allowedRoles = Array.isArray(roles)
    ? roles
    : adminOnly
      ? ['admin']
      : null;

  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return {
      session,
      errorResponse: NextResponse.json(
        { error: 'Forbidden. You do not have permission for this action.' },
        { status: 403 }
      ),
    };
  }

  return { session, errorResponse: null };
}
