import type { NextRequest } from "next/server";
import { authenticateRequest, requireRole } from "@/lib/api/auth";
import { apiError, apiSuccess, cleanSearchParams, parseJsonBody } from "@/lib/api/response";
import { listPaymentsQuerySchema } from "@/lib/validators/schemas";
import { addPayment, listPayments } from "@/lib/services/paymentService";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const { id } = await context.params;
    const query = listPaymentsQuerySchema
      .omit({ slotId: true })
      .parse(cleanSearchParams(request.nextUrl.searchParams));

    const result = await listPayments({
      ...query,
      slotId: id,
      requireSlotExists: true,
    });

    return apiSuccess({ items: result.items }, 200, { pagination: result.pagination });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await authenticateRequest(request);
    requireRole(user, ["admin"]);

    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const payment = await addPayment(id, body);

    return apiSuccess({ payment }, 201);
  } catch (err) {
    return apiError(err);
  }
}
