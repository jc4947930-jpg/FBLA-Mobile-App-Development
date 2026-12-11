import { z } from "zod";
import type { TripDraft, ValidationIssue } from "../../domain";
import { currencySchema, dateSchema, inviteCodeSchema, nameSchema } from "../../lib/fields";
import { parseWith } from "../../lib/parse";
import type { Result } from "../../lib/result";

export const tripFormSchema = z.object({
  name: nameSchema,
  destination: nameSchema,
  startDate: dateSchema,
  endDate: dateSchema,
  currency: currencySchema,
  status: z.enum(["planning", "active", "completed"]),
  inviteCode: inviteCodeSchema,
  coverEmoji: z.string().trim().min(1, "Choose an emoji").max(8, "Use a shorter emoji"),
});

export function parseTripForm(input: unknown): Result<TripDraft, ValidationIssue[]> {
  return parseWith(tripFormSchema, input);
}
