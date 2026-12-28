import { z } from "zod";

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid resource ID format.");

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  password: z.string().min(1, "Password is required."),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(1, "Refresh token is required."),
});

export const logoutSchema = z
  .object({
    refreshToken: z.string().trim().min(1).optional(),
  })
  .optional();

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1, "Page must be at least 1.").default(1),
  limit: z.coerce.number().int().min(1, "Limit must be at least 1.").max(100, "Limit cannot exceed 100.").default(20),
});

export const slotTypeEnum = z.enum(["FIX", "NON_FIX"]);
export const slotStatusEnum = z.enum(["ACTIVE", "COMPLETED", "OVERDUE"]);

const mobileSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/\s+/g, ""))
  .refine((val) => /^[6-9]\d{9}$/.test(val), {
    message: "Please enter a valid 10-digit mobile number starting with 6-9.",
  });

const validDateSchema = z
  .union([z.string(), z.date()])
  .transform((val) => (val instanceof Date ? val : new Date(val)))
  .refine((d) => !isNaN(d.getTime()), {
    message: "Please enter a valid date.",
  });

export const createSlotSchema = z
  .object({
    type: slotTypeEnum,
    quantity: z.coerce.number().int().min(1, "Quantity must be at least 1.").default(1),
    investorName: z.string().trim().min(1, "Investor name is required."),
    mobileNo: mobileSchema,
    investmentDate: validDateSchema,
    returnDate: validDateSchema,
    amount: z.coerce.number().positive("Investment amount must be greater than 0."),
    returnAmount: z.coerce.number().positive("Return amount must be greater than 0."),
  })
  .refine((data) => data.returnDate > data.investmentDate, {
    message: "Return date must be after investment date.",
    path: ["returnDate"],
  });

export const updateSlotSchema = z
  .object({
    type: slotTypeEnum.optional(),
    quantity: z.coerce.number().int().min(1, "Quantity must be at least 1.").optional(),
    investorName: z.string().trim().min(1, "Investor name cannot be empty.").optional(),
    mobileNo: mobileSchema.optional(),
    investmentDate: validDateSchema.optional(),
    returnDate: validDateSchema.optional(),
    amount: z.coerce.number().positive("Investment amount must be greater than 0.").optional(),
    returnAmount: z.coerce.number().positive("Return amount must be greater than 0.").optional(),
    status: slotStatusEnum.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update.",
  });

export const listSlotsQuerySchema = paginationQuerySchema.extend({
  status: slotStatusEnum.optional(),
  type: slotTypeEnum.optional(),
  search: z.string().trim().optional(),
  syncStatus: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v !== "false"),
});

export const paymentTypeEnum = z.enum(["TDS", "BOOKING"]);

export const createPaymentSchema = z.object({
  type: paymentTypeEnum,
  amount: z.coerce.number().positive("Amount must be greater than 0."),
  paidAt: validDateSchema,
  note: z.string().trim().max(500, "Note cannot exceed 500 characters.").optional(),
});

export const listPaymentsQuerySchema = paginationQuerySchema.extend({
  slotId: objectIdSchema.optional(),
  type: paymentTypeEnum.optional(),
});

export const monthKeySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "monthKey must be in YYYY-MM format.");

export const monthlyConfigBodySchema = z.object({
  perSlotAmount: z.coerce.number().positive("Per slot amount must be greater than 0."),
  investmentDate: z
    .union([z.string(), z.date(), z.null()])
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null || val === "") return null;
      return val instanceof Date ? val : new Date(val);
    })
    .refine((d) => d === undefined || d === null || !isNaN(d.getTime()), {
      message: "Please enter a valid investment date.",
    }),
  monthLabel: z.string().trim().max(50).nullable().optional(),
  yearLabel: z.string().trim().max(10).nullable().optional(),
});
