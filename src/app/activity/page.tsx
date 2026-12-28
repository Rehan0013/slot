import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import ActivityDashboard from "@/components/ActivityDashboard";
import { getAllSlotsAndPayments } from "@/lib/services/slotService";

export const revalidate = 0;

export default async function ActivityPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { slots: rawSlots, payments } = await getAllSlotsAndPayments({ syncStatus: false });

  const slots = rawSlots.map((s) => ({
    id: s.id,
    type: s.type,
    quantity: s.quantity,
    investorName: s.investorName,
    mobileNo: s.mobileNo,
    investmentDate: s.investmentDate,
    returnDate: s.returnDate,
    amount: s.amount,
    returnAmount: s.netReturnAmount,
    status: s.status,
  }));

  return <ActivityDashboard slots={slots} payments={payments} />;
}
