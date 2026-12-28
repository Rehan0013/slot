import type { NextRequest } from "next/server";
import { assertRecordOwnership, authenticateRequest, requireRole } from "@/lib/api/auth";
import { apiError, apiSuccess, parseJsonBody } from "@/lib/api/response";
import { deleteSlot, getSlotById, updateSlot } from "@/lib/services/slotService";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const { id } = await context.params;
    const result = await getSlotById(id, { syncStatus: true });
    assertRecordOwnership(user, result.slot as unknown as Record<string, unknown>);

    return apiSuccess(result);
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const slot = await updateSlot(id, body);

    return apiSuccess({ slot });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const { id } = await context.params;
    const result = await deleteSlot(id);

    return apiSuccess(result);
  } catch (err) {
    return apiError(err);
  }
}
