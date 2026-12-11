import { invoke } from "@tauri-apps/api/core";
import type { ValidationIssue } from "../domain";
import { dateSchema } from "../lib/fields";
import { err, fromPromise, ok, type Result } from "../lib/result";
import { isTauriRuntime } from "./runtime";

export interface TripDates {
  startDate: string;
  endDate: string;
}

export const END_BEFORE_START = "End date must be on or after the start date";

/**
 * Seam for the Rust `validate_trip` command.
 * shortcut: outside Tauri (Vitest and `npm run dev`) this repeats the date rule;
 * the phone calls the command. Keep the message identical to validate.rs.
 */
export async function validateTrip(dates: TripDates): Promise<Result<void, ValidationIssue[]>> {
  if (!isTauriRuntime()) {
    const issues = localTripIssues(dates);
    return issues.length > 0 ? err(issues) : ok(undefined);
  }
  const invoked = await fromPromise(
    invoke<ValidationIssue[]>("validate_trip", {
      startDate: dates.startDate,
      endDate: dates.endDate,
    }),
    "Could not check the trip dates.",
  );
  if (!invoked.ok) {
    return err([{ field: "form", code: "unavailable", message: invoked.error }]);
  }
  return invoked.value.length > 0 ? err(invoked.value) : ok(undefined);
}

export function localTripIssues(dates: TripDates): ValidationIssue[] {
  const start = dateSchema.safeParse(dates.startDate);
  const end = dateSchema.safeParse(dates.endDate);
  if (!start.success || !end.success) return [];
  if (end.data < start.data) {
    return [{ field: "endDate", code: "end_before_start", message: END_BEFORE_START }];
  }
  return [];
}
