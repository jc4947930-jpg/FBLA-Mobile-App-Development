import { z } from "zod";
import type { ValidationIssue } from "../../domain";
import { textSchema } from "../../lib/fields";
import { parseWith } from "../../lib/parse";
import type { Result } from "../../lib/result";

export const vaultFormSchema = z.object({
  tripId: z.string().uuid(),
  label: textSchema,
  body: textSchema,
  visibility: z.enum(["all", "organizer"]),
});

export function parseVaultForm(
  input: unknown,
): Result<z.infer<typeof vaultFormSchema>, ValidationIssue[]> {
  return parseWith(vaultFormSchema, input);
}
