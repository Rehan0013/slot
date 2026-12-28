import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { updateSlot } from "@/app/actions/slots";
import SlotForm from "@/components/SlotForm";
import { getSlotById } from "@/lib/services/slotService";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function Page({ params }: PageProps) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;

  let data;
  try {
    data = await getSlotById(id, { syncStatus: false });
  } catch {
    notFound();
  }

  const initialData = {
    id: data.slot.id,
    type: data.slot.type,
    quantity: data.slot.quantity,
    investorName: data.slot.investorName,
    mobileNo: data.slot.mobileNo,
    investmentDate: data.slot.investmentDate,
    returnDate: data.slot.returnDate,
    amount: data.slot.amount,
    returnAmount: data.slot.returnAmount,
    status: data.slot.status,
  };

  const updateSlotWithId = updateSlot.bind(null, id);

  return (
    <SlotForm
      initialData={initialData}
      onSubmitAction={updateSlotWithId}
      isEditing
    />
  );
}
