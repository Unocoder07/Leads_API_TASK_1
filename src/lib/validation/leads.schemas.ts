import { z } from "zod";
import { LEAD_STATUSES } from "@/lib/status/transitions";
import { validationError, type ErrorDetail } from "@/lib/errors/api-error";

export const LEAD_SOURCES = [
  "website",
  "instagram",
  "facebook",
  "phone",
  "referral",
] as const;

export type LeadSource = (typeof LEAD_SOURCES)[number];

const sourceSchema = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase())
  .pipe(z.enum(LEAD_SOURCES));

const statusSchema = z.enum(LEAD_STATUSES);

const optionalEmail = z.preprocess((value) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed.toLowerCase();
}, z.union([z.null(), z.email().max(254)]));

const optionalLookingFor = z.preprocess((value) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}, z.union([z.null(), z.string().max(2000)]));

const optionalBudget = z.preprocess((value) => {
  if (value === undefined || value === null) return null;
  return value;
}, z.union([
  z.null(),
  z
    .number({ error: "Budget must be a finite number." })
    .finite()
    .nonnegative("Budget must be greater than or equal to zero."),
]));

export const createLeadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required.")
      .max(200, "Name must be at most 200 characters."),
    phone: z.string().trim().min(1, "Phone is required."),
    email: optionalEmail.optional().default(null),
    source: sourceSchema,
    budget: optionalBudget.optional().default(null),
    looking_for: optionalLookingFor.optional().default(null),
  })
  .strict();

export const listLeadsQuerySchema = z
  .object({
    status: statusSchema.optional(),
    source: sourceSchema.optional(),
    page: z.coerce
      .number()
      .int()
      .min(1, "Page must be at least 1.")
      .default(1),
    limit: z.coerce
      .number()
      .int()
      .min(1, "Limit must be at least 1.")
      .max(100, "Limit must be at most 100.")
      .default(20),
  })
  .strict();

export const leadIdSchema = z.uuid("Lead id must be a valid UUID.");

export const patchLeadSchema = z
  .object({
    status: statusSchema.optional(),
    note: z
      .string()
      .trim()
      .min(1, "Note must not be empty.")
      .max(5000, "Note must be at most 5000 characters.")
      .optional(),
  })
  .strict()
  .refine((data) => data.status !== undefined || data.note !== undefined, {
    message: "At least one of status or note is required.",
  });

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type ListLeadsQuery = z.infer<typeof listLeadsQuerySchema>;
export type PatchLeadInput = z.infer<typeof patchLeadSchema>;

export function parseOrThrow<T>(
  schema: z.ZodType<T>,
  data: unknown,
  message = "Request validation failed.",
): T {
  const result = schema.safeParse(data);

  if (result.success) {
    return result.data;
  }

  const details: ErrorDetail[] = result.error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "(root)",
    message: issue.message,
  }));

  throw validationError(message, details);
}
