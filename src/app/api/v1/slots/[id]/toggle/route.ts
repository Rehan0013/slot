import type { NextRequest } from "next/server";
import { authenticateRequest, requireRole } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { toggleSlotCompletion } from "@/lib/services/slotService";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const { id } = await context.params;
    const slot = await toggleSlotCompletion(id);

    return apiSuccess({ slot });
  } catch (err) {
    return apiError(err);
  }
}
