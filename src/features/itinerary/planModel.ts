import type { Activity, Conflict, Member, ValidationIssue } from "../../domain";
import { formatCents, parseCents } from "../../lib/money";
import { ok, type Result } from "../../lib/result";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface ActivityFormValue {
  title: string;
  day: string;
  startTime: string;
  endTime: string;
  location: string;
  notes: string;
  estCost: string;
  attendeeIds: string[];
}

export function emptyActivityForm(day: string, attendeeIds: string[]): ActivityFormValue {
  return {
    title: "",
    day,
    startTime: "",
    endTime: "",
    location: "",
    notes: "",
    estCost: "",
    attendeeIds,
  };
}

export function tripDays(start: string, end: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || start > end) {
    return [];
  }
  const days: string[] = [];
  let cursor = start;
  while (cursor <= end && days.length < 366) {
    days.push(cursor);
    const next = nextIsoDay(cursor);
    if (!next || next === cursor) break;
    cursor = next;
  }
  return days;
}

export function dayLabel(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const weekday = WEEKDAYS[date.getUTCDay()] ?? iso;
  return `${weekday} ${Number(match[2])}/${Number(match[3])}`;
}

export function optionalCost(text: string): Result<number | null, string> {
  const trimmed = text.trim();
  if (trimmed === "") return ok(null);
  if (trimmed === "0" || trimmed === "0.0" || trimmed === "0.00") return ok(0);
  return parseCents(trimmed);
}

export function centsToInput(cents: number | null): string {
  if (cents === null) return "";
  const whole = Math.trunc(Math.abs(cents) / 100);
  const fraction = String(Math.abs(cents) % 100).padStart(2, "0");
  return `${cents < 0 ? "-" : ""}${whole}.${fraction}`;
}

export function costLabel(cents: number | null, currency: string): string | null {
  if (cents === null) return null;
  const formatted = formatCents(cents, currency);
  return formatted.ok ? `Est. ${formatted.value}` : null;
}

export function messageFor(issues: ValidationIssue[], field: string): string | undefined {
  return issues.find((issue) => issue.field === field)?.message;
}

export function conflictSummary(
  conflicts: Conflict[],
  activities: Pick<Activity, "id" | "title">[],
  members: Pick<Member, "id" | "displayName">[],
): string | null {
  if (conflicts.length === 0) return null;
  return conflicts
    .map((conflict) => {
      const people = nameList(members, conflict.memberIds);
      const verb = conflict.memberIds.length === 1 ? "is" : "are";
      return `${people} ${verb} on both ${titleOf(activities, conflict.activityId)} and ${titleOf(activities, conflict.otherActivityId)} (${conflict.overlapMinutes} min)`;
    })
    .join(". ");
}

export function activityWarnings(
  activityId: string,
  conflicts: Conflict[],
  activities: Pick<Activity, "id" | "title">[],
  members: Pick<Member, "id" | "displayName">[],
): string[] {
  return conflicts
    .filter((conflict) => conflict.activityId === activityId || conflict.otherActivityId === activityId)
    .map((conflict) => {
      const other = conflict.activityId === activityId ? conflict.otherActivityId : conflict.activityId;
      return `Conflict: overlaps ${titleOf(activities, other)} for ${nameList(members, conflict.memberIds)}, ${conflict.overlapMinutes} min.`;
    });
}

/** The option id with the most votes, "tie" when several share it, or null when nobody has voted. */
export function pollWinner(optionIds: string[], votes: { optionId: string }[]): string | "tie" | null {
  const counts = new Map(optionIds.map((id) => [id, 0]));
  for (const vote of votes) {
    if (!counts.has(vote.optionId)) continue;
    counts.set(vote.optionId, (counts.get(vote.optionId) ?? 0) + 1);
  }
  let top = 0;
  let leaders: string[] = [];
  for (const [id, count] of counts) {
    if (count > top) {
      top = count;
      leaders = [id];
    } else if (count === top && count > 0) {
      leaders.push(id);
    }
  }
  if (top === 0) return null;
  if (leaders.length !== 1) return "tie";
  return leaders[0] ?? null;
}

function titleOf(activities: Pick<Activity, "id" | "title">[], id: string): string {
  return activities.find((activity) => activity.id === id)?.title ?? "an activity";
}

function nameList(members: Pick<Member, "id" | "displayName">[], ids: string[]): string {
  const names = ids.map((id) => members.find((member) => member.id === id)?.displayName ?? "a traveler");
  if (names.length <= 1) return names[0] ?? "A traveler";
  const last = names[names.length - 1] ?? "a traveler";
  return `${names.slice(0, -1).join(", ")} and ${last}`;
}

function nextIsoDay(iso: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
