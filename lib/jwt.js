import { SignJWT, jwtVerify } from 'jose';

export const AUTH_COOKIE_NAME = 'gb_auth_token';

function getSecretKey() {
  const secret =
    process.env.JWT_SECRET || 'glory-bible-dev-fallback-secret-change-in-prod';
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
