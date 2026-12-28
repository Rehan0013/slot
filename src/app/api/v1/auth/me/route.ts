import type { NextRequest } from "next/server";
import { authenticateRequest, requireRole } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);
    return apiSuccess({ user });
  } catch (err) {
    return apiError(err);
  }
}
