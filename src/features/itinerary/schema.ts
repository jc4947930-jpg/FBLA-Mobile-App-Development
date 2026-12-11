import { z } from "zod";
import type { ValidationIssue } from "../../domain";
import { dateSchema, nameSchema, notesSchema, textSchema, timeSchema } from "../../lib/fields";
import { parseWith } from "../../lib/parse";
import type { Result } from "../../lib/result";

const idSchema = z.string().uuid("Expected an id");

export const activityFormSchema = z.object({
  tripId: idSchema,
  day: dateSchema,
  startTime: timeSchema,
  endTime: timeSchema,
  title: nameSchema,
  location: textSchema,
  notes: notesSchema,
  estCostCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable(),
  createdBy: idSchema,
  attendeeIds: z.array(idSchema),
});

export const pollFormSchema = z.object({
  tripId: idSchema,
  question: textSchema,
  closesAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/, "Use an ISO time")
    .nullable(),
  createdBy: idSchema,
  options: z
    .array(
      z.object({
        label: nameSchema,
        activityDraftJson: z.string().nullable(),
      }),
    )
    .min(2, "Add at least 2 options")
    .max(5, "Use 5 options or fewer"),
});

export function parseActivityForm(
  input: unknown,
): Result<z.infer<typeof activityFormSchema>, ValidationIssue[]> {
  return parseWith(activityFormSchema, input);
}

export function parsePollForm(
  input: unknown,
): Result<z.infer<typeof pollFormSchema>, ValidationIssue[]> {
  return parseWith(pollFormSchema, input);
}
