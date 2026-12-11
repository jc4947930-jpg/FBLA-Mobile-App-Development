import { z } from "zod";
import type { ValidationIssue } from "../../domain";
import { textSchema } from "../../lib/fields";
import { parseWith } from "../../lib/parse";
import type { Result } from "../../lib/result";

export const feedFormSchema = z.object({
  tripId: z.string().uuid(),
  authorMemberId: z.string().uuid(),
  kind: z.enum(["announcement", "update", "poll_ref"]),
  body: textSchema,
});

export function parseFeedForm(
  input: unknown,
): Result<z.infer<typeof feedFormSchema>, ValidationIssue[]> {
  return parseWith(feedFormSchema, input);
}
