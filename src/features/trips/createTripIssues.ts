import type { ValidationIssue } from "../../domain";
import type { NewTripInput } from "../../services/tripWorkflow";
import { validateTrip } from "../../services/validateTrip";
import { parseCreateTrip } from "./schema";

/** Zod first, then the validate_trip seam. A field keeps the syntax message. */
export async function createTripIssues(input: NewTripInput): Promise<ValidationIssue[]> {
  const parsed = parseCreateTrip(input);
  const semantic = await validateTrip({ startDate: input.startDate, endDate: input.endDate });
  const syntax = parsed.ok ? [] : parsed.error;
  const seen = new Set(syntax.map((issue) => issue.field));
  const extra = semantic.ok ? [] : semantic.error.filter((issue) => !seen.has(issue.field));
  return [...syntax, ...extra];
}

export function messageFor(issues: ValidationIssue[], field: string): string | undefined {
  return issues.find((issue) => issue.field === field)?.message;
}
