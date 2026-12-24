import { z } from "zod";

const text = (max) => z.string().trim().min(1).max(max);
const objectId = z.string().regex(/^[0-9a-f]{24}$/i, "invalid id");
const paise = (min) => z.number().int().min(min).max(Number.MAX_SAFE_INTEGER);

export const signupSchema = z.object({
  name: text(60),
  email: z.string().trim().toLowerCase().email("invalid email"),
  password: z.string().min(8).max(72),
});

export const guestSchema = z.object({ name: text(60) });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1),
  password: z.string().min(1),
});

export const createGroupSchema = z.object({ name: text(80) });
export const joinGroupSchema = z.object({ inviteCode: text(40) });

export const expenseSchema = z.object({
  description: text(140),
  totalPaise: paise(1),
  payer: objectId,
  splitType: z.enum(["equal", "exact", "percentage", "shares"]),
  participants: z
    .array(z.object({ userId: objectId, value: paise(0).optional() }))
    .min(1)
    .max(50),
});