"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { getSession } from "@/lib/session";
import { ServiceError } from "@/lib/services/errors";
import {
  addPayment as addPaymentService,
  deletePayment as deletePaymentService,
} from "@/lib/services/paymentService";

function extractPaymentError(err: unknown, fallback: string): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message || fallback;
  }
  if (err instanceof ServiceError) {
    return err.message;
  }
  console.error("Payment server action error:", err);
  return fallback;
}

export async function addPayment(
  slotId: string,
  type: "TDS" | "BOOKING",
  amount: number,
  paidAtStr: string,
  note?: string
) {
  const session = await getSession();
  if (!session) {
    return { error: "Unauthorized." };
  }

  if (!slotId || !type || !amount || !paidAtStr) {
    return { error: "All fields are required." };
  }

  try {
    await addPaymentService(slotId, {
      type,
      amount,
      paidAt: paidAtStr,
      note,
    });
  } catch (err: unknown) {
    return { error: extractPaymentError(err, "Failed to add payment. Please try again.") };
  }

  revalidatePath("/");
  revalidatePath(`/slots/${slotId}`);
  return { success: true };
}

export async function deletePayment(paymentId: string, slotId: string) {
  const session = await getSession();
  if (!session) {
    return { error: "Unauthorized." };
  }

  try {
    await deletePaymentService(paymentId, slotId);
  } catch (err: unknown) {
    return { error: extractPaymentError(err, "Failed to delete payment.") };
  }

  revalidatePath("/");
  revalidatePath(`/slots/${slotId}`);
  return { success: true };
}
