import type { NextRequest } from "next/server";
import { apiError, apiSuccess, parseJsonBody } from "@/lib/api/response";
import { checkRateLimit } from "@/lib/api/rateLimit";
import { loginSchema } from "@/lib/validators/schemas";
import { authenticateCredentials, issueAuthTokens } from "@/lib/services/authService";
import { tooManyRequests } from "@/lib/services/errors";

export async function POST(request: NextRequest) {
  const rateLimit = await checkRateLimit(request, {
    bucket: "auth:login",
    limit: 10,
    windowMs: 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return apiError(
      tooManyRequests("Too many login attempts. Please try again later.", {
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      }),
      rateLimit.headers
    );
  }

  try {
    const body = await parseJsonBody(request);
    const { username, password } = loginSchema.parse(body);

    const user = await authenticateCredentials(username, password);
    const tokens = await issueAuthTokens(user);

    return apiSuccess(
      {
        user,
        ...tokens,
      },
      200,
      undefined,
      rateLimit.headers
    );
  } catch (err) {
    return apiError(err, rateLimit.headers);
  }
}
