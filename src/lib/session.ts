import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

function getSecretKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET environment variable is not configured.");
  }
  return new TextEncoder().encode(secret);
}

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60; // 1 hour
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

export interface AuthTokenPayload {
  userId: string;
  username?: string;
  name?: string;
  role?: string;
  tokenType?: "access" | "refresh";
  jti?: string;
  exp?: number;
  iat?: number;
  [key: string]: unknown;
}

export async function encrypt(payload: Record<string, unknown>, expiresIn: string | number = "24h") {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getSecretKey());
}

export async function decrypt(input: string): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(input, getSecretKey(), {
      algorithms: ["HS256"],
    });
    return payload as AuthTokenPayload;
  } catch {
    return null;
  }
}

export async function signAccessToken(user: {
  id: string;
  username: string;
  name: string;
  role: string;
}) {
  const jti = crypto.randomUUID();
  const token = await encrypt(
    {
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      tokenType: "access",
      jti,
    },
    `${ACCESS_TOKEN_TTL_SECONDS}s`
  );
  return { token, jti, expiresIn: ACCESS_TOKEN_TTL_SECONDS };
}

export async function signRefreshToken(user: { id: string; username: string }) {
  const jti = crypto.randomUUID();
  const token = await encrypt(
    {
      userId: user.id,
      username: user.username,
      tokenType: "refresh",
      jti,
    },
    `${REFRESH_TOKEN_TTL_SECONDS}s`
  );
  return { token, jti, expiresIn: REFRESH_TOKEN_TTL_SECONDS };
}

export function isWebSessionToken(
  payload: AuthTokenPayload | null
): payload is AuthTokenPayload {
  if (!payload || !payload.userId) return false;
  return payload.tokenType !== "access" && payload.tokenType !== "refresh";
}

export async function getSession() {
  const cookieStore = await cookies();
  const session = cookieStore.get("session")?.value;
  if (!session) return null;
  const payload = await decrypt(session);
  return isWebSessionToken(payload) ? payload : null;
}

export async function updateSession(request: NextRequest) {
  const session = request.cookies.get("session")?.value;
  if (!session) return null;

  const parsed = await decrypt(session);
  if (!isWebSessionToken(parsed)) return null;

  const res = NextResponse.next();
  const encryptedSession = await encrypt({
    ...parsed,
    exp: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
  });

  res.cookies.set({
    name: "session",
    value: encryptedSession,
    httpOnly: true,
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return res;
}
