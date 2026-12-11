import { z } from "zod";
import type { ValidationIssue } from "../../domain";
import { textSchema } from "../../lib/fields";
import { parseWith } from "../../lib/parse";
import type { Result } from "../../lib/result";

export const checklistFormSchema = z.object({
  tripId: z.string().uuid(),
  text: textSchema,
  group: z.enum(["packing", "todo"]),
  assigneeMemberId: z.string().uuid().nullable(),
  done: z.boolean(),
});

export function parseChecklistForm(
  input: unknown,
): Result<z.infer<typeof checklistFormSchema>, ValidationIssue[]> {
  return parseWith(checklistFormSchema, input);
}
