import type { NextRequest } from "next/server";

const ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
const ALLOWED_HEADERS = "Content-Type, Authorization, X-Requested-With";
const EXPOSED_HEADERS = "X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After";

export function getCorsHeaders(request?: NextRequest | Request): Record<string, string> {
  const configured = process.env.CORS_ALLOWED_ORIGINS?.trim();
  const origin = request?.headers.get("origin")?.trim() || "";

  let allowOrigin = "*";
  const extra: Record<string, string> = {};

  if (configured && configured !== "*") {
    const allowedList = configured
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (origin && allowedList.includes(origin)) {
      allowOrigin = origin;
      extra["Vary"] = "Origin";
    } else if (allowedList.length > 0) {
      allowOrigin = allowedList[0];
      extra["Vary"] = "Origin";
    }
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": ALLOWED_METHODS,
    "Access-Control-Allow-Headers": ALLOWED_HEADERS,
    "Access-Control-Expose-Headers": EXPOSED_HEADERS,
    "Access-Control-Max-Age": "86400",
    ...extra,
  };
}
