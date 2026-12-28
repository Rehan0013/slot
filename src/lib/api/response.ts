import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { ServiceError, badRequest } from "@/lib/services/errors";

export function apiSuccess<T>(
  data: T,
  status = 200,
  meta?: Record<string, unknown>,
  headers?: HeadersInit
) {
  return NextResponse.json(
    {
      success: true,
      data,
      ...(meta ? { meta } : {}),
    },
    { status, headers }
  );
}

export function apiError(err: unknown, headers?: HeadersInit) {
  if (err instanceof ServiceError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      },
      { status: err.status, headers }
    );
  }

  if (err instanceof ZodError) {
    const fieldErrors = err.issues.map((issue) => ({
      path: issue.path.join(".") || "body",
      message: issue.message,
    }));
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: fieldErrors[0]?.message || "Validation failed.",
          details: fieldErrors,
        },
      },
      { status: 400, headers }
    );
  }

  if (err && typeof err === "object" && "name" in err && (err as { name: string }).name === "CastError") {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_ID",
          message: "Invalid resource identifier.",
        },
      },
      { status: 400, headers }
    );
  }

  if (err && typeof err === "object" && "code" in err && (err as { code: number }).code === 11000) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "CONFLICT",
          message: "A record with this unique identifier already exists.",
        },
      },
      { status: 409, headers }
    );
  }

  console.error("Unhandled API error:", err);
  return NextResponse.json(
    {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected internal error occurred.",
      },
    },
    { status: 500, headers }
  );
}

export async function parseJsonBody(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw badRequest("Request body must be valid JSON.", undefined, "INVALID_JSON");
  }
}

export function cleanSearchParams(searchParams: URLSearchParams): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    if (value !== "") {
      obj[key] = value;
    }
  }
  return obj;
}
