import type { NextRequest } from "next/server";
import dbConnect from "@/lib/db";
import RateLimit from "@/models/RateLimit";

function getClientIdentifier(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
  headers: Record<string, string>;
}

async function incrementRateLimitCounter(
  key: string,
  windowMs: number
): Promise<{ count: number; resetAtMs: number }> {
  await dbConnect();

  for (let attempt = 0; attempt < 3; attempt++) {
    const now = new Date();
    const nextResetAt = new Date(now.getTime() + windowMs);

    const active = await RateLimit.findOneAndUpdate(
      { key, resetAt: { $gt: now } },
      { $inc: { count: 1 } },
      { new: true }
    ).lean();

    if (active) {
      return { count: active.count, resetAtMs: new Date(active.resetAt).getTime() };
    }

    const reset = await RateLimit.findOneAndUpdate(
      { key, resetAt: { $lte: now } },
      { $set: { count: 1, resetAt: nextResetAt } },
      { new: true }
    ).lean();

    if (reset) {
      return { count: reset.count, resetAtMs: new Date(reset.resetAt).getTime() };
    }

    try {
      const created = await RateLimit.create({
        key,
        count: 1,
        resetAt: nextResetAt,
      });
      return { count: created.count, resetAtMs: created.resetAt.getTime() };
    } catch (err: unknown) {
      const isDuplicate =
        err && typeof err === "object" && "code" in err && (err as { code: number }).code === 11000;
      if (!isDuplicate || attempt === 2) {
        throw err;
      }
    }
  }

  throw new Error("Failed to update rate limit counter.");
}

export async function checkRateLimit(
  request: NextRequest,
  options: { bucket: string; limit: number; windowMs: number }
): Promise<RateLimitResult> {
  const clientId = getClientIdentifier(request);
  const key = `${options.bucket}:${clientId}`;

  const { count, resetAtMs } = await incrementRateLimitCounter(key, options.windowMs);
  const now = Date.now();

  const allowed = count <= options.limit;
  const remaining = Math.max(0, options.limit - count);
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - now) / 1000));

  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(options.limit),
    "X-RateLimit-Remaining": String(remaining),
    "X-RateLimit-Reset": String(Math.ceil(resetAtMs / 1000)),
  };

  if (!allowed) {
    headers["Retry-After"] = String(retryAfterSeconds);
  }

  return {
    allowed,
    limit: options.limit,
    remaining,
    resetAt: resetAtMs,
    retryAfterSeconds,
    headers,
  };
}
