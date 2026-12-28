"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { getSession } from "@/lib/session";
import { ServiceError } from "@/lib/services/errors";
import {
  createSlot as createSlotService,
  updateSlot as updateSlotService,
  deleteSlot as deleteSlotService,
  toggleSlotCompletion as toggleSlotCompletionService,
} from "@/lib/services/slotService";

function extractActionError(err: unknown, fallback: string): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message || fallback;
  }
  if (err instanceof ServiceError) {
    return err.message;
  }
  console.error("Slot server action error:", err);
  return fallback;
}

export async function createSlot(formData: FormData) {
  const session = await getSession();
  if (!session) {
    return { error: "Unauthorized." };
  }

  const type = formData.get("slot_type") as string;
  const investorName = formData.get("investor_name") as string;
  const mobileNo = formData.get("mobile_no") as string;
  const investmentDateStr = formData.get("investment_date") as string;
  const returnDateStr = formData.get("return_date") as string;
  const amountStr = formData.get("amount") as string;
  const returnAmountStr = formData.get("return_amount") as string;
  const quantityStr = formData.get("quantity") as string;

  if (!type || !investorName || !mobileNo || !investmentDateStr || !returnDateStr || !amountStr || !returnAmountStr) {
    return { error: "All fields are required." };
  }

  try {
    await createSlotService({
      type,
      investorName,
      mobileNo,
      investmentDate: investmentDateStr,
      returnDate: returnDateStr,
      amount: amountStr,
      returnAmount: returnAmountStr,
      quantity: quantityStr ? quantityStr : 1,
    });
  } catch (err: unknown) {
    return { error: extractActionError(err, "Failed to create investment slot. Please try again.") };
  }

  revalidatePath("/");
  redirect("/");
}

export async function updateSlot(id: string, formData: FormData) {
  const session = await getSession();
  if (!session) {
    return { error: "Unauthorized." };
  }

  const type = formData.get("slot_type") as string;
  const investorName = formData.get("investor_name") as string;
  const mobileNo = formData.get("mobile_no") as string;
  const investmentDateStr = formData.get("investment_date") as string;
  const returnDateStr = formData.get("return_date") as string;
  const amountStr = formData.get("amount") as string;
  const returnAmountStr = formData.get("return_amount") as string;
  const statusInput = formData.get("status") as string | null;
  const quantityStr = formData.get("quantity") as string;

  if (!type || !investorName || !mobileNo || !investmentDateStr || !returnDateStr || !amountStr || !returnAmountStr) {
    return { error: "All fields are required." };
  }

  try {
    await updateSlotService(id, {
      type,
      investorName,
      mobileNo,
      investmentDate: investmentDateStr,
      returnDate: returnDateStr,
      amount: amountStr,
      returnAmount: returnAmountStr,
      quantity: quantityStr ? quantityStr : 1,
      status: statusInput || "ACTIVE",
    });
  } catch (err: unknown) {
    return { error: extractActionError(err, "Failed to update slot. Please try again.") };
  }

  revalidatePath("/");
  revalidatePath(`/slots/${id}`);
  redirect(`/slots/${id}`);
}

export async function deleteSlot(id: string) {
  const session = await getSession();
  if (!session) {
    return { error: "Unauthorized." };
  }

  try {
    await deleteSlotService(id);
  } catch (err: unknown) {
    return { error: extractActionError(err, "Failed to delete slot.") };
  }

  revalidatePath("/");
  redirect("/");
}

export async function toggleSlotCompletion(id: string, currentStatus: string) {
  const session = await getSession();
  if (!session) {
    return { error: "Unauthorized." };
  }

  try {
    await toggleSlotCompletionService(id, currentStatus);
  } catch (err: unknown) {
    return { error: extractActionError(err, "Failed to update slot status.") };
  }

  revalidatePath("/");
  revalidatePath(`/slots/${id}`);
}
