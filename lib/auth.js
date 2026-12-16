import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export const AUTH_COOKIE_NAME = 'gb_auth_token';

function getSecretKey() {
  const secret =
    process.env.JWT_SECRET || 'glory-bibbls-dev-fallback-secret-change-in-prod';
  return new TextEncoder().encode(secret);
}

export async function signAuthToken(payload) {
  return new SignJWT({
    sub: String(payload.userId),
    name: payload.name,
    email: payload.email,
    role: payload.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey());
}

export async function verifyAuthToken(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return {
      userId: payload.sub,
      name: payload.name,
      email: payload.email,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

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
