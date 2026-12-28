import type { NextRequest } from "next/server";
import { authenticateRequest, requireRole } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { deletePayment } from "@/lib/services/paymentService";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ paymentId: string }> }
) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const { paymentId } = await context.params;
    const result = await deletePayment(paymentId);

    return apiSuccess(result);
  } catch (err) {
    return apiError(err);
  }
}
