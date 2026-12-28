import type { NextRequest } from "next/server";
import { authenticateRequest, requireRole } from "@/lib/api/auth";
import { apiError, apiSuccess, parseJsonBody } from "@/lib/api/response";
import { saveMonthlyConfig } from "@/lib/services/monthlyConfigService";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ monthKey: string }> }
) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const { monthKey } = await context.params;
    const body = await parseJsonBody(request);
    const config = await saveMonthlyConfig(monthKey, body);

    return apiSuccess({ config });
  } catch (err) {
    return apiError(err);
  }
}
