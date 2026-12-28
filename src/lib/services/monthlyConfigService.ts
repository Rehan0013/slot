import dbConnect from "@/lib/db";
import MonthlyConfig from "@/models/MonthlyConfig";
import { monthKeySchema, monthlyConfigBodySchema } from "@/lib/validators/schemas";

export interface MonthlyConfigDTO {
  id: string;
  monthKey: string;
  perSlotAmount: number;
  investmentDate: string | null;
  monthLabel: string | null;
  yearLabel: string | null;
}

function serializeMonthlyConfig(c: {
  _id: unknown;
  monthKey: string;
  perSlotAmount: number;
  investmentDate?: Date | null;
  monthLabel?: string | null;
  yearLabel?: string | null;
}): MonthlyConfigDTO {
  return {
    id: String(c._id),
    monthKey: c.monthKey,
    perSlotAmount: c.perSlotAmount,
    investmentDate: c.investmentDate ? new Date(c.investmentDate).toISOString() : null,
    monthLabel: c.monthLabel || null,
    yearLabel: c.yearLabel || null,
  };
}

export async function listMonthlyConfigs(options: { page?: number; limit?: number } = {}) {
  await dbConnect();

  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));

  const [total, rawConfigs] = await Promise.all([
    MonthlyConfig.countDocuments({}),
    MonthlyConfig.find({})
      .sort({ monthKey: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    items: rawConfigs.map(serializeMonthlyConfig),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getMonthlyConfigsMap(): Promise<Record<string, Omit<MonthlyConfigDTO, "id">>> {
  await dbConnect();
  const rawConfigs = await MonthlyConfig.find().lean();

  return rawConfigs.reduce((acc: Record<string, Omit<MonthlyConfigDTO, "id">>, c) => {
    acc[c.monthKey] = {
      monthKey: c.monthKey,
      perSlotAmount: c.perSlotAmount,
      investmentDate: c.investmentDate ? new Date(c.investmentDate).toISOString() : null,
      monthLabel: c.monthLabel || null,
      yearLabel: c.yearLabel || null,
    };
    return acc;
  }, {});
}

export async function saveMonthlyConfig(monthKey: string, input: unknown): Promise<MonthlyConfigDTO> {
  const validMonthKey = monthKeySchema.parse(monthKey);
  const data = monthlyConfigBodySchema.parse(input);

  await dbConnect();

  const updateSet: Record<string, unknown> = {
    perSlotAmount: data.perSlotAmount,
  };

  if (data.investmentDate !== undefined) {
    updateSet.investmentDate = data.investmentDate;
  }
  if (data.monthLabel !== undefined) {
    updateSet.monthLabel = data.monthLabel;
  }
  if (data.yearLabel !== undefined) {
    updateSet.yearLabel = data.yearLabel;
  }

  const saved = await MonthlyConfig.findOneAndUpdate(
    { monthKey: validMonthKey },
    { $set: updateSet },
    { upsert: true, new: true }
  ).lean();

  return serializeMonthlyConfig(saved!);
}
