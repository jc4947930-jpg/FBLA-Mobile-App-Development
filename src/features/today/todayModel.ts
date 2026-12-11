import { formatDistanceStrict } from "date-fns";
import type { Activity, Member } from "../../domain";

export const REMINDER_LEAD_MS = 30 * 60 * 1000;

export const REMINDER_EXPLANATION =
  "Tagalong can remind this phone 30 minutes before the next activity. The reminder stays on this phone and is not sent anywhere. Android will ask you to allow notifications.";

export function localDayIso(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function atLocal(day: string, time: string): Date | null {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const clock = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!date || !clock) return null;
  return new Date(
    Number(date[1]),
    Number(date[2]) - 1,
    Number(date[3]),
    Number(clock[1]),
    Number(clock[2]),
    0,
    0,
  );
}

export function todaysActivities(activities: Activity[], day: string): Activity[] {
  return activities
    .filter((activity) => activity.day === day)
    .slice()
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title));
}

/** The first activity in the list that has not ended. Pass today's list, already sorted. */
export function upNext(activities: Activity[], now: Date): Activity | null {
  return (
    activities.find((activity) => {
      const end = atLocal(activity.day, activity.endTime);
      return end !== null && end.getTime() > now.getTime();
    }) ?? null
  );
}

export function timeUntilLabel(activity: Activity, now: Date): string {
  const start = atLocal(activity.day, activity.startTime);
  const end = atLocal(activity.day, activity.endTime);
  if (!start || !end) return "Time not set";
  if (now.getTime() >= start.getTime() && now.getTime() < end.getTime()) return "Happening now";
  if (now.getTime() >= end.getTime()) return "Ended";
  return formatDistanceStrict(start, now, { addSuffix: true });
}

/** When to fire the reminder. Null once that moment is no longer in the future. */
export function reminderInstant(activity: Activity, now: Date): Date | null {
  const start = atLocal(activity.day, activity.startTime);
  if (!start || now.getTime() >= start.getTime()) return null;
  const at = new Date(start.getTime() - REMINDER_LEAD_MS);
  if (at.getTime() <= now.getTime()) return null;
  return at;
}

export function reminderBlock(activity: Activity | null, now: Date): string | null {
  if (!activity) return "Nothing else is scheduled today, so there is no reminder to set.";
  if (reminderInstant(activity, now)) return null;
  const start = atLocal(activity.day, activity.startTime);
  if (start && now.getTime() >= start.getTime()) {
    return "This activity has already started, so there is no 30-minute reminder.";
  }
  return "The next activity starts in under 30 minutes, so a reminder would already be in the past.";
}

export function attendeeLine(memberIds: string[], members: Pick<Member, "id" | "displayName">[]): string {
  const names = members.filter((member) => memberIds.includes(member.id)).map((member) => member.displayName);
  return names.length > 0 ? names.join(", ") : "No one is marked as going";
}

export function locationLine(location: string): string {
  const trimmed = location.trim();
  return trimmed || "No location yet";
}
