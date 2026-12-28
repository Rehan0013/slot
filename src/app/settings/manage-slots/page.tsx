import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import ManageSlotsClient from "@/components/ManageSlotsClient";
import { getAllSlotsAndPayments } from "@/lib/services/slotService";

export const revalidate = 0;

export default async function ManageSlotsPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { slots: rawSlots } = await getAllSlotsAndPayments({ syncStatus: false });

  const slots = rawSlots.map((s) => ({
    id: s.id,
    type: s.type,
    quantity: s.quantity,
    investorName: s.investorName,
    mobileNo: s.mobileNo,
    investmentDate: s.investmentDate,
    returnDate: s.returnDate,
    amount: s.amount,
    returnAmount: s.returnAmount,
    status: s.status,
  }));

  return <ManageSlotsClient slots={slots} />;
}
