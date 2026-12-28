import type { NextRequest } from "next/server";
import { authenticateRequest, requireRole } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getAnalyticsOverview } from "@/lib/services/analyticsService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const overview = await getAnalyticsOverview({ syncStatus: true });
    return apiSuccess(overview);
  } catch (err) {
    return apiError(err);
  }
}
