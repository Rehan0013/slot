import dbConnect from "@/lib/db";
import Payment from "@/models/Payment";
import Slot from "@/models/Slot";
import { createPaymentSchema, objectIdSchema } from "@/lib/validators/schemas";
import { notFound } from "@/lib/services/errors";

export interface PaymentDTO {
  id: string;
  slotId: string;
  type: "TDS" | "BOOKING";
  amount: number;
  paidAt: string;
  note: string;
  createdAt?: string;
}

export function serializePayment(p: {
  _id: unknown;
  slotId: unknown;
  type: "TDS" | "BOOKING";
  amount: number;
  paidAt: Date;
  note?: string;
  createdAt?: Date;
}): PaymentDTO {
  return {
    id: String(p._id),
    slotId: String(p.slotId),
    type: p.type,
    amount: p.amount,
    paidAt: new Date(p.paidAt).toISOString(),
    note: p.note || "",
    ...(p.createdAt ? { createdAt: new Date(p.createdAt).toISOString() } : {}),
  };
}

export async function listPayments(options: {
  page?: number;
  limit?: number;
  slotId?: string;
  type?: "TDS" | "BOOKING";
  requireSlotExists?: boolean;
}) {
  await dbConnect();

  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));
  const filter: Record<string, unknown> = {};

  if (options.slotId) {
    const validSlotId = objectIdSchema.parse(options.slotId);
    if (options.requireSlotExists) {
      const exists = await Slot.exists({ _id: validSlotId });
      if (!exists) {
        throw notFound("Slot not found.");
      }
    }
    filter.slotId = validSlotId;
  }

  if (options.type) {
    filter.type = options.type;
  }

  const [total, rawPayments] = await Promise.all([
    Payment.countDocuments(filter),
    Payment.find(filter)
      .sort({ paidAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items: rawPayments.map(serializePayment),
    pagination: { page, limit, total, totalPages },
  };
}

export async function addPayment(slotId: string, input: unknown): Promise<PaymentDTO> {
  const validSlotId = objectIdSchema.parse(slotId);
  const data = createPaymentSchema.parse(input);

  await dbConnect();
  const slotExists = await Slot.exists({ _id: validSlotId });
  if (!slotExists) {
    throw notFound("Slot not found.");
  }

  const newPayment = new Payment({
    slotId: validSlotId,
    type: data.type,
    amount: data.amount,
    paidAt: data.paidAt,
    note: data.note || undefined,
  });

  const saved = await newPayment.save();
  return serializePayment(saved.toObject());
}

export async function deletePayment(
  paymentId: string,
  expectedSlotId?: string
): Promise<{ deletedId: string; slotId: string }> {
  const validPaymentId = objectIdSchema.parse(paymentId);
  await dbConnect();

  const query: Record<string, unknown> = { _id: validPaymentId };
  if (expectedSlotId) {
    query.slotId = objectIdSchema.parse(expectedSlotId);
  }

  const deleted = await Payment.findOneAndDelete(query).lean();
  if (!deleted) {
    throw notFound("Payment not found.");
  }

  return {
    deletedId: String(deleted._id),
    slotId: String(deleted.slotId),
  };
}
