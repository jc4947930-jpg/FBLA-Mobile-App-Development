import type { ActivityDraft, ValidationIssue } from "../../domain";
import { validateActivity } from "../../services/itinerary";
import { parseActivityForm } from "./schema";

/** Zod first, then validate_activity. A field keeps the syntax message. */
export async function activityIssues(
  draft: ActivityDraft,
  trip: { startDate: string; endDate: string },
): Promise<ValidationIssue[]> {
  const syntax = parseActivityForm(draft);
  const semantic = await validateActivity({
    day: draft.day,
    startTime: draft.startTime,
    endTime: draft.endTime,
    tripStart: trip.startDate,
    tripEnd: trip.endDate,
  });
  const syntaxIssues = syntax.ok ? [] : syntax.error;
  const seen = new Set(syntaxIssues.map((issue) => issue.field));
  const extra = semantic.ok ? [] : semantic.error.filter((issue) => !seen.has(issue.field));
  return [...syntaxIssues, ...extra];
}
