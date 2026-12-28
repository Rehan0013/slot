import type { NextRequest } from "next/server";
import { authenticateRequest, requireRole } from "@/lib/api/auth";
import { apiError, apiSuccess, cleanSearchParams, parseJsonBody } from "@/lib/api/response";
import { listSlotsQuerySchema } from "@/lib/validators/schemas";
import { createSlot, listSlots } from "@/lib/services/slotService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const query = listSlotsQuerySchema.parse(cleanSearchParams(request.nextUrl.searchParams));
    const result = await listSlots(query);

    return apiSuccess({ items: result.items }, 200, { pagination: result.pagination });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const body = await parseJsonBody(request);
    const slot = await createSlot(body);

    return apiSuccess({ slot }, 201);
  } catch (err) {
    return apiError(err);
  }
}
