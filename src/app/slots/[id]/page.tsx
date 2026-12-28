import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import SlotDetails from "../../../components/SlotDetails";
import { getSlotById } from "@/lib/services/slotService";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const revalidate = 0;

export default async function Page({ params }: PageProps) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;

  let data;
  try {
    data = await getSlotById(id, { syncStatus: true });
  } catch {
    notFound();
  }

  const formattedSlot = {
    id: data.slot.id,
    type: data.slot.type,
    quantity: data.slot.quantity,
    investorName: data.slot.investorName,
    mobileNo: data.slot.mobileNo,
    investmentDate: data.slot.investmentDate,
    returnDate: data.slot.returnDate,
    amount: data.slot.amount,
    returnAmount: data.slot.netReturnAmount,
    status: data.slot.status,
  };

  return <SlotDetails slot={formattedSlot} payments={data.payments} />;
}
