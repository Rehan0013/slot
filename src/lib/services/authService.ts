import bcrypt from "bcryptjs";
import dbConnect from "@/lib/db";
import User from "@/models/User";
import {
  decrypt,
  signAccessToken,
  signRefreshToken,
} from "@/lib/session";
import { isTokenJtiRevoked, revokeTokenJti } from "@/lib/api/tokenStore";
import { objectIdSchema } from "@/lib/validators/schemas";
import { unauthorized } from "@/lib/services/errors";

export interface SafeUserDTO {
  id: string;
  name: string;
  username: string;
  role: "admin";
  createdAt: string;
}

function serializeUser(userDoc: {
  _id: unknown;
  name: string;
  username: string;
  createdAt?: Date;
}): SafeUserDTO {
  return {
    id: String(userDoc._id),
    name: userDoc.name || userDoc.username,
    username: userDoc.username,
    role: "admin",
    createdAt: userDoc.createdAt ? new Date(userDoc.createdAt).toISOString() : new Date().toISOString(),
  };
}

export async function authenticateCredentials(username: string, password: string): Promise<SafeUserDTO> {
  await dbConnect();
  const user = await User.findOne({ username: username.toLowerCase().trim() }).lean();
  if (!user) {
    throw unauthorized("Invalid credentials.", "INVALID_CREDENTIALS");
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw unauthorized("Invalid credentials.", "INVALID_CREDENTIALS");
  }

  return serializeUser(user);
}

export async function getUserProfile(userId: string): Promise<SafeUserDTO> {
  const parsedId = objectIdSchema.safeParse(userId);
  if (!parsedId.success) {
    throw unauthorized("Invalid user identifier in token.");
  }

  await dbConnect();
  const user = await User.findById(parsedId.data).select("-passwordHash").lean();
  if (!user) {
    throw unauthorized("Authenticated user no longer exists.");
  }

  return serializeUser(user);
}

export async function issueAuthTokens(user: SafeUserDTO) {
  const [access, refresh] = await Promise.all([
    signAccessToken({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    }),
    signRefreshToken({
      id: user.id,
      username: user.username,
    }),
  ]);

  return {
    accessToken: access.token,
    refreshToken: refresh.token,
    tokenType: "Bearer" as const,
    expiresIn: access.expiresIn,
  };
}

export async function refreshAuthTokens(refreshToken: string) {
  const payload = await decrypt(refreshToken);
  if (!payload || !payload.userId || payload.tokenType !== "refresh") {
    throw unauthorized("Invalid or expired refresh token.", "INVALID_REFRESH_TOKEN");
  }

  if (await isTokenJtiRevoked(payload.jti)) {
    throw unauthorized("Refresh token has been revoked.", "TOKEN_REVOKED");
  }

  const user = await getUserProfile(String(payload.userId));

  // Rotate refresh token by revoking the used one
  await revokeTokenJti(payload.jti, payload.exp);

  const tokens = await issueAuthTokens(user);
  return { user, ...tokens };
}

export async function revokeSessionTokens(options: {
  accessJti?: string;
  accessExp?: number;
  refreshToken?: string;
}) {
  if (options.accessJti) {
    await revokeTokenJti(options.accessJti, options.accessExp);
  }

  if (options.refreshToken) {
    const payload = await decrypt(options.refreshToken);
    if (payload && payload.tokenType === "refresh" && payload.jti) {
      await revokeTokenJti(payload.jti, payload.exp);
    }
  }
}
