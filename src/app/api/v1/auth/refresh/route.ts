import type { NextRequest } from "next/server";
import { apiError, apiSuccess, parseJsonBody } from "@/lib/api/response";
import { checkRateLimit } from "@/lib/api/rateLimit";
import { refreshTokenSchema } from "@/lib/validators/schemas";
import { refreshAuthTokens } from "@/lib/services/authService";
import { tooManyRequests } from "@/lib/services/errors";

export async function POST(request: NextRequest) {
  const rateLimit = await checkRateLimit(request, {
    bucket: "auth:refresh",
    limit: 20,
    windowMs: 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return apiError(
      tooManyRequests("Too many token refresh requests. Please try again later.", {
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      }),
      rateLimit.headers
    );
  }

  try {
    const body = await parseJsonBody(request);
    const { refreshToken } = refreshTokenSchema.parse(body);

    const result = await refreshAuthTokens(refreshToken);

    return apiSuccess(result, 200, undefined, rateLimit.headers);
  } catch (err) {
    return apiError(err, rateLimit.headers);
  }
}
