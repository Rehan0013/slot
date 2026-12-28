import { getAllSlotsAndPayments } from "@/lib/services/slotService";
import { getMonthlyConfigsMap } from "@/lib/services/monthlyConfigService";

export async function getAnalyticsOverview(options: { syncStatus?: boolean } = {}) {
  const [{ slots, payments }, configs] = await Promise.all([
    getAllSlotsAndPayments({ syncStatus: options.syncStatus }),
    getMonthlyConfigsMap(),
  ]);

  const totalInvested = slots.reduce((sum, s) => sum + s.amount, 0);
  const totalReturn = slots.reduce((sum, s) => sum + s.netReturnAmount, 0);
  const totalProfit = totalReturn - totalInvested;
  const roiMarginPercent =
    totalInvested > 0 ? Number(((totalProfit / totalInvested) * 100).toFixed(2)) : 0;

  const fixCount = slots.filter((s) => s.type === "FIX").length;
  const nonFixCount = slots.filter((s) => s.type === "NON_FIX").length;

  const activeCount = slots.filter((s) => s.status === "ACTIVE").length;
  const completedCount = slots.filter((s) => s.status === "COMPLETED").length;
  const overdueCount = slots.filter((s) => s.status === "OVERDUE").length;

  const totalTdsCollected = payments
    .filter((p) => p.type === "TDS")
    .reduce((sum, p) => sum + p.amount, 0);
  const totalBookingCollected = payments
    .filter((p) => p.type === "BOOKING")
    .reduce((sum, p) => sum + p.amount, 0);

  return {
    summary: {
      totalSlots: slots.length,
      activeCount,
      completedCount,
      overdueCount,
      fixCount,
      nonFixCount,
      totalInvested,
      totalReturn,
      totalProfit,
      roiMarginPercent,
      totalTdsCollected,
      totalBookingCollected,
    },
    slots,
    configs,
  };
}
