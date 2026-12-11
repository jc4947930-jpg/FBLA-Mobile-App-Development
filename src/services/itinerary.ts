import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import type {
  Activity,
  ActivityCheck,
  ActivityDraft,
  ActivityPatch,
  ActivitySpan,
  Attendance,
  Conflict,
  Member,
  Poll,
  PollDraft,
  PollVote,
  Trip,
  ValidationIssue,
  VoteDraft,
} from "../domain";
import { dateSchema, timeSchema } from "../lib/fields";
import { err, fromPromise, ok, type Result } from "../lib/result";
import type { Repositories } from "../data/repositories";
import { getRepositories } from "./trips";
import { isTauriRuntime } from "./runtime";

export const END_NOT_AFTER_START = "End time must be after the start time";

export interface PlanSnapshot {
  trip: Trip;
  members: Member[];
  activities: Activity[];
  polls: Poll[];
  conflicts: Conflict[];
}

/**
 * Seam for the Rust `validate_activity` command.
 * shortcut: outside Tauri this repeats the same rules; the phone calls the command.
 * Keep the messages identical to domain/activity.rs.
 */
export async function validateActivity(
  input: ActivityCheck,
): Promise<Result<void, ValidationIssue[]>> {
  if (!isTauriRuntime()) {
    const issues = localActivityIssues(input);
    return issues.length > 0 ? err(issues) : ok(undefined);
  }
  const invoked = await fromPromise(
    invoke<ValidationIssue[]>("validate_activity", {
      day: input.day,
      startTime: input.startTime,
      endTime: input.endTime,
      tripStart: input.tripStart,
      tripEnd: input.tripEnd,
    }),
    "Could not check the activity.",
  );
  if (!invoked.ok) {
    return err([{ field: "form", code: "unavailable", message: invoked.error }]);
  }
  return invoked.value.length > 0 ? err(invoked.value) : ok(undefined);
}

export function localActivityIssues(input: ActivityCheck): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const day = dateSchema.safeParse(input.day);
  const start = timeSchema.safeParse(input.startTime);
  const end = timeSchema.safeParse(input.endTime);
  const tripStart = dateSchema.safeParse(input.tripStart);
  const tripEnd = dateSchema.safeParse(input.tripEnd);
  if (!day.success) issues.push({ field: "day", code: "invalid_date", message: "Enter a real date" });
  if (!start.success) issues.push({ field: "startTime", code: "invalid_time", message: "Use HH:mm" });
  if (!end.success) issues.push({ field: "endTime", code: "invalid_time", message: "Use HH:mm" });
  if (start.success && end.success && end.data <= start.data) {
    issues.push({ field: "endTime", code: "not_after_start", message: END_NOT_AFTER_START });
  }
  if (day.success) {
    const tripOk = tripStart.success && tripEnd.success && tripEnd.data >= tripStart.data;
    if (!tripOk) {
      issues.push({ field: "day", code: "trip_dates", message: "Trip dates are not usable" });
    } else if (day.data < tripStart.data || day.data > tripEnd.data) {
      issues.push({
        field: "day",
        code: "outside_trip",
        message: `Pick a day from ${input.tripStart} to ${input.tripEnd}`,
      });
    }
  }
  return issues;
}

export async function findConflicts(
  activities: ActivitySpan[],
  attendees: Attendance[],
): Promise<Result<Conflict[], string>> {
  if (!isTauriRuntime()) return err("Open Tagalong on the phone to check the schedule.");
  return fromPromise(
    invoke<Conflict[]>("find_conflicts", { activities, attendees }),
    "Could not check the schedule.",
  );
}

export async function loadPlan(tripId: string): Promise<Result<PlanSnapshot | null, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  const loaded = await fromPromise(readPlan(ready.value, tripId), "Could not load the plan.");
  if (!loaded.ok) return loaded;
  if (!loaded.value) return ok(null);
  const conflicts = await findConflicts(
    loaded.value.activities.map((activity) => ({
      id: activity.id,
      day: activity.day,
      startTime: activity.startTime,
      endTime: activity.endTime,
    })),
    loaded.value.activities.flatMap((activity) =>
      activity.attendeeIds.map((memberId) => ({ activityId: activity.id, memberId })),
    ),
  );
  if (!conflicts.ok) return conflicts;
  return ok({ ...loaded.value, conflicts: conflicts.value });
}

async function readPlan(repos: Repositories, tripId: string): Promise<Omit<PlanSnapshot, "conflicts"> | null> {
  const trip = await repos.trips.get(tripId);
  if (!trip) return null;
  const [members, activities, polls] = await Promise.all([
    repos.members.listByTrip(tripId),
    repos.activities.listByTrip(tripId),
    repos.polls.listByTrip(tripId),
  ]);
  return { trip, members, activities, polls };
}

export async function createActivity(draft: ActivityDraft): Promise<Result<Activity, string>> {
  return withActivities((activities) => activities.insert(draft), "Could not add the activity.");
}

export async function updateActivity(id: string, draft: ActivityDraft): Promise<Result<Activity, string>> {
  const patch: ActivityPatch = {
    day: draft.day,
    startTime: draft.startTime,
    endTime: draft.endTime,
    title: draft.title,
    location: draft.location,
    notes: draft.notes,
    estCostCents: draft.estCostCents,
    createdBy: draft.createdBy,
    attendeeIds: draft.attendeeIds,
  };
  return withActivities((activities) => activities.update(id, patch), "Could not save the activity.");
}

export async function deleteActivity(id: string): Promise<Result<void, string>> {
  return withActivities((activities) => activities.remove(id), "Could not delete the activity.");
}

export async function createPoll(draft: PollDraft): Promise<Result<Poll, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(ready.value.polls.insert(draft), "Could not create the poll.");
}

export async function castVote(draft: VoteDraft): Promise<Result<PollVote, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(ready.value.polls.vote(draft), "Could not save the vote.");
}

/** Search URL for the maps app. `geo:` needs no API key; the capability allow-list permits it. */
export function mapsSearchUrl(location: string): string {
  return `geo:0,0?q=${encodeURIComponent(location.trim())}`;
}

export async function openInMaps(location: string): Promise<Result<void, string>> {
  const trimmed = location.trim();
  if (!trimmed) return err("Add a location before opening Maps.");
  if (!isTauriRuntime()) return err("Open Tagalong on the phone to launch Maps.");
  return fromPromise(openUrl(mapsSearchUrl(trimmed)), "Could not open Maps.");
}

function withActivities<T>(
  run: (activities: Repositories["activities"]) => Promise<T>,
  message: string,
): Promise<Result<T, string>> {
  return getRepositories().then((ready) => {
    if (!ready.ok) return ready;
    return fromPromise(run(ready.value.activities), message);
  });
}
