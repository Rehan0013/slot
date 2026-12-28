"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { saveMonthlyConfig as saveMonthlyConfigService } from "@/lib/services/monthlyConfigService";

export async function saveMonthlyConfig(
  monthKey: string,
  data: {
    perSlotAmount: number;
    investmentDate?: string | null;
    monthLabel?: string | null;
    yearLabel?: string | null;
  }
) {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized.");
  }

  try {
    await saveMonthlyConfigService(monthKey, data);
    revalidatePath("/analytics");
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to save config";
    console.error("Failed to save monthly config:", error);
    throw new Error(message);
  }
}
