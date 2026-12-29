import type { NextRequest } from "next/server";
import { decrypt, type AuthTokenPayload } from "@/lib/session";
import { isTokenJtiRevoked } from "@/lib/api/tokenStore";
import { forbidden, unauthorized } from "@/lib/services/errors";
import { getUserProfile, type SafeUserDTO } from "@/lib/services/authService";

export interface AuthContext {
  user: SafeUserDTO;
  tokenPayload: AuthTokenPayload;
}

export async function authenticateRequest(request: NextRequest): Promise<AuthContext> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    throw unauthorized("Missing Authorization header.");
  }

  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    throw unauthorized("Invalid Authorization header format. Expected 'Bearer <token>'.");
  }

  const token = match[1].trim();
  const payload = await decrypt(token);
  if (!payload || !payload.userId) {
    throw unauthorized("Invalid or expired access token.");
  }

  if (payload.tokenType !== "access") {
    throw unauthorized("Invalid token type. Access token required.");
  }

  if (await isTokenJtiRevoked(payload.jti)) {
    throw unauthorized("Token has been revoked.");
  }

  const user = await getUserProfile(String(payload.userId));
  return { user, tokenPayload: payload };
}

export function requireRole(user: SafeUserDTO, allowedRoles: string[]) {
  if (!allowedRoles.includes(user.role)) {
    throw forbidden("Insufficient permissions for this resource.");
  }
}

export function assertRecordOwnership(
  user: SafeUserDTO,
  record: { userId?: unknown; ownerId?: unknown } | null | undefined
) {
  if (!record) return;
  const ownerId = record.userId ?? record.ownerId;
  if (ownerId && String(ownerId) !== user.id && user.role !== "admin") {
    throw forbidden("You do not own this record.");
  }
}
