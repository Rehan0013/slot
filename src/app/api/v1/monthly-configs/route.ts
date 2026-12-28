import type { NextRequest } from "next/server";
import { authenticateRequest, requireRole } from "@/lib/api/auth";
import { apiError, apiSuccess, cleanSearchParams } from "@/lib/api/response";
import { paginationQuerySchema } from "@/lib/validators/schemas";
import { listMonthlyConfigs } from "@/lib/services/monthlyConfigService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const query = paginationQuerySchema.parse(cleanSearchParams(request.nextUrl.searchParams));
    const result = await listMonthlyConfigs(query);

    return apiSuccess({ items: result.items }, 200, { pagination: result.pagination });
  } catch (err) {
    return apiError(err);
  }
}
