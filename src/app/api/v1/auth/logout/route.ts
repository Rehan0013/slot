import type { NextRequest } from "next/server";
import { authenticateRequest } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { checkRateLimit } from "@/lib/api/rateLimit";
import { logoutSchema } from "@/lib/validators/schemas";
import { revokeSessionTokens } from "@/lib/services/authService";
import { badRequest, tooManyRequests } from "@/lib/services/errors";

export async function POST(request: NextRequest) {
  const rateLimit = await checkRateLimit(request, {
    bucket: "auth:logout",
    limit: 20,
    windowMs: 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return apiError(
      tooManyRequests("Too many logout requests. Please try again later.", {
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      }),
      rateLimit.headers
    );
  }

  try {
    const { tokenPayload } = await authenticateRequest(request);

    let refreshToken: string | undefined;
    const rawBody = await request.text();
    if (rawBody.trim().length > 0) {
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawBody);
      } catch {
        throw badRequest("Request body must be valid JSON.", undefined, "INVALID_JSON");
      }
      const parsedBody = logoutSchema.parse(parsedJson);
      refreshToken = parsedBody?.refreshToken;
    }

    await revokeSessionTokens({
      accessJti: tokenPayload.jti,
      accessExp: tokenPayload.exp,
      refreshToken,
    });

    return apiSuccess({ loggedOut: true }, 200, undefined, rateLimit.headers);
  } catch (err) {
    return apiError(err, rateLimit.headers);
  }
}
