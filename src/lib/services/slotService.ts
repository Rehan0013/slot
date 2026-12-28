import dbConnect from "@/lib/db";
import Slot from "@/models/Slot";
import Payment from "@/models/Payment";
import {
  createSlotSchema,
  objectIdSchema,
  updateSlotSchema,
} from "@/lib/validators/schemas";
import { badRequest, notFound } from "@/lib/services/errors";
import { serializePayment, type PaymentDTO } from "@/lib/services/paymentService";

export interface SlotDTO {
  id: string;
  type: "FIX" | "NON_FIX";
  quantity: number;
  investorName: string;
  mobileNo: string;
  investmentDate: string;
  returnDate: string;
  amount: number;
  returnAmount: number;
  tdsPaid: number;
  netReturnAmount: number;
  status: "ACTIVE" | "COMPLETED" | "OVERDUE";
  createdAt?: string;
  updatedAt?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function computeSlotStatus(
  returnDate: Date,
  currentStatus?: "ACTIVE" | "COMPLETED" | "OVERDUE"
): "ACTIVE" | "COMPLETED" | "OVERDUE" {
  if (currentStatus === "COMPLETED") {
    return "COMPLETED";
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const returnDateOnly = new Date(returnDate);
  returnDateOnly.setHours(0, 0, 0, 0);
  return today > returnDateOnly ? "OVERDUE" : "ACTIVE";
}

function serializeSlot(
  slotDoc: {
    _id: unknown;
    type: "FIX" | "NON_FIX";
    quantity?: number;
    investorName: string;
    mobileNo: string;
    investmentDate: Date;
    returnDate: Date;
    amount: number;
    returnAmount: number;
    status: "ACTIVE" | "COMPLETED" | "OVERDUE";
    createdAt?: Date;
    updatedAt?: Date;
  },
  tdsPaid = 0
): SlotDTO {
  return {
    id: String(slotDoc._id),
    type: slotDoc.type,
    quantity: slotDoc.quantity ?? 1,
    investorName: slotDoc.investorName,
    mobileNo: slotDoc.mobileNo,
    investmentDate: new Date(slotDoc.investmentDate).toISOString(),
    returnDate: new Date(slotDoc.returnDate).toISOString(),
    amount: slotDoc.amount,
    returnAmount: slotDoc.returnAmount,
    tdsPaid,
    netReturnAmount: slotDoc.returnAmount - tdsPaid,
    status: slotDoc.status,
    ...(slotDoc.createdAt ? { createdAt: new Date(slotDoc.createdAt).toISOString() } : {}),
    ...(slotDoc.updatedAt ? { updatedAt: new Date(slotDoc.updatedAt).toISOString() } : {}),
  };
}

export async function syncAllSlotStatuses() {
  await dbConnect();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  await Promise.all([
    Slot.updateMany({ status: "ACTIVE", returnDate: { $lt: today } }, { $set: { status: "OVERDUE" } }),
    Slot.updateMany({ status: "OVERDUE", returnDate: { $gte: today } }, { $set: { status: "ACTIVE" } }),
  ]);
}

export async function listSlots(options: {
  page?: number;
  limit?: number;
  status?: "ACTIVE" | "COMPLETED" | "OVERDUE";
  type?: "FIX" | "NON_FIX";
  search?: string;
  syncStatus?: boolean;
}): Promise<{ items: SlotDTO[]; pagination: PaginationMeta }> {
  await dbConnect();

  if (options.syncStatus !== false) {
    await syncAllSlotStatuses();
  }

  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));

  const filter: Record<string, unknown> = {};
  if (options.status) filter.status = options.status;
  if (options.type) filter.type = options.type;
  if (options.search && options.search.trim()) {
    const safeRegex = new RegExp(escapeRegex(options.search.trim()), "i");
    filter.$or = [{ investorName: safeRegex }, { mobileNo: safeRegex }];
  }

  const [total, rawSlots] = await Promise.all([
    Slot.countDocuments(filter),
    Slot.find(filter)
      .sort({ returnDate: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const slotIds = rawSlots.map((s) => s._id);
  const tdsPayments =
    slotIds.length > 0
      ? await Payment.find({ slotId: { $in: slotIds }, type: "TDS" }).lean()
      : [];

  const tdsBySlot = new Map<string, number>();
  for (const payment of tdsPayments) {
    const key = String(payment.slotId);
    tdsBySlot.set(key, (tdsBySlot.get(key) ?? 0) + payment.amount);
  }

  const items = rawSlots.map((s) => serializeSlot(s, tdsBySlot.get(String(s._id)) ?? 0));
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items,
    pagination: { page, limit, total, totalPages },
  };
}

export async function getAllSlotsAndPayments(options: { syncStatus?: boolean } = {}): Promise<{
  slots: SlotDTO[];
  payments: PaymentDTO[];
}> {
  await dbConnect();

  if (options.syncStatus) {
    await syncAllSlotStatuses();
  }

  const [rawSlots, rawPayments] = await Promise.all([
    Slot.find({}).sort({ returnDate: 1, _id: 1 }).lean(),
    Payment.find({}).lean(),
  ]);

  const tdsBySlot = new Map<string, number>();
  for (const p of rawPayments) {
    if (p.type === "TDS") {
      const key = String(p.slotId);
      tdsBySlot.set(key, (tdsBySlot.get(key) ?? 0) + p.amount);
    }
  }

  return {
    slots: rawSlots.map((s) => serializeSlot(s, tdsBySlot.get(String(s._id)) ?? 0)),
    payments: rawPayments.map(serializePayment),
  };
}

export async function getSlotById(
  id: string,
  options: { syncStatus?: boolean } = { syncStatus: true }
): Promise<{ slot: SlotDTO; payments: PaymentDTO[] }> {
  const validId = objectIdSchema.parse(id);
  await dbConnect();

  const existing = await Slot.findById(validId).lean();
  if (!existing) {
    throw notFound("Slot not found.");
  }

  if (options.syncStatus !== false && existing.status !== "COMPLETED") {
    const syncedStatus = computeSlotStatus(existing.returnDate, existing.status);
    if (syncedStatus !== existing.status) {
      await Slot.findByIdAndUpdate(validId, { $set: { status: syncedStatus } });
      existing.status = syncedStatus;
    }
  }

  const rawPayments = await Payment.find({ slotId: validId }).sort({ paidAt: -1 }).lean();
  const tdsPaid = rawPayments
    .filter((p) => p.type === "TDS")
    .reduce((sum, p) => sum + p.amount, 0);

  return {
    slot: serializeSlot(existing, tdsPaid),
    payments: rawPayments.map(serializePayment),
  };
}

export async function createSlot(input: unknown): Promise<SlotDTO> {
  const data = createSlotSchema.parse(input);
  await dbConnect();

  const status = computeSlotStatus(data.returnDate);
  const newSlot = new Slot({
    type: data.type,
    quantity: data.quantity,
    investorName: data.investorName,
    mobileNo: data.mobileNo,
    investmentDate: data.investmentDate,
    returnDate: data.returnDate,
    amount: data.amount,
    returnAmount: data.returnAmount,
    status,
  });

  const saved = await newSlot.save();
  return serializeSlot(saved.toObject(), 0);
}

export async function updateSlot(id: string, input: unknown): Promise<SlotDTO> {
  const validId = objectIdSchema.parse(id);
  const data = updateSlotSchema.parse(input);

  await dbConnect();
  const existing = await Slot.findById(validId).lean();
  if (!existing) {
    throw notFound("Slot not found.");
  }

  const nextInvestmentDate = data.investmentDate ?? new Date(existing.investmentDate);
  const nextReturnDate = data.returnDate ?? new Date(existing.returnDate);

  if (nextReturnDate <= nextInvestmentDate) {
    throw badRequest("Return date must be after investment date.", [
      { path: "returnDate", message: "Return date must be after investment date." },
    ]);
  }

  const requestedStatus = data.status ?? existing.status;
  const nextStatus = computeSlotStatus(nextReturnDate, requestedStatus);

  const updatePayload: Record<string, unknown> = {
    ...(data.type !== undefined ? { type: data.type } : {}),
    ...(data.quantity !== undefined ? { quantity: data.quantity } : {}),
    ...(data.investorName !== undefined ? { investorName: data.investorName } : {}),
    ...(data.mobileNo !== undefined ? { mobileNo: data.mobileNo } : {}),
    ...(data.investmentDate !== undefined ? { investmentDate: data.investmentDate } : {}),
    ...(data.returnDate !== undefined ? { returnDate: data.returnDate } : {}),
    ...(data.amount !== undefined ? { amount: data.amount } : {}),
    ...(data.returnAmount !== undefined ? { returnAmount: data.returnAmount } : {}),
    status: nextStatus,
    updatedAt: new Date(),
  };

  const updated = await Slot.findByIdAndUpdate(validId, { $set: updatePayload }, { new: true }).lean();
  if (!updated) {
    throw notFound("Slot not found.");
  }

  const tdsPayments = await Payment.find({ slotId: validId, type: "TDS" }).lean();
  const tdsPaid = tdsPayments.reduce((sum, p) => sum + p.amount, 0);

  return serializeSlot(updated, tdsPaid);
}

export async function toggleSlotCompletion(id: string, currentStatus?: string): Promise<SlotDTO> {
  const validId = objectIdSchema.parse(id);
  await dbConnect();

  const slot = await Slot.findById(validId).lean();
  if (!slot) {
    throw notFound("Slot not found.");
  }

  const effectiveStatus = currentStatus ?? slot.status;
  let newStatus: "ACTIVE" | "COMPLETED" | "OVERDUE" = "COMPLETED";
  if (effectiveStatus === "COMPLETED") {
    newStatus = computeSlotStatus(new Date(slot.returnDate));
  }

  const updated = await Slot.findByIdAndUpdate(
    validId,
    { $set: { status: newStatus, updatedAt: new Date() } },
    { new: true }
  ).lean();

  if (!updated) {
    throw notFound("Slot not found.");
  }

  const tdsPayments = await Payment.find({ slotId: validId, type: "TDS" }).lean();
  const tdsPaid = tdsPayments.reduce((sum, p) => sum + p.amount, 0);

  return serializeSlot(updated, tdsPaid);
}

export async function deleteSlot(id: string): Promise<{ deletedId: string; deletedPaymentsCount: number }> {
  const validId = objectIdSchema.parse(id);
  await dbConnect();

  const deletedSlot = await Slot.findByIdAndDelete(validId).lean();
  if (!deletedSlot) {
    throw notFound("Slot not found.");
  }

  const paymentDeleteResult = await Payment.deleteMany({ slotId: validId });
  return {
    deletedId: validId,
    deletedPaymentsCount: paymentDeleteResult.deletedCount ?? 0,
  };
}
