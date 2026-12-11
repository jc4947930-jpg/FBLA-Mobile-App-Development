import type { Activity, Expense, Member, Trip } from "../../domain";
import type { TripDump } from "../../services/recap";
import {
  expenseMoneyLabel,
  personRows,
  personSpendSentence,
  totalSpent,
  totalSpentSentence,
} from "../budget/budgetModel";
import { dayLabel, tripDays } from "../itinerary/planModel";
import { attendeeLine, locationLine } from "../today/todayModel";

export interface RecapStats {
  dayCount: number;
  activityCount: number;
  totalSpentCents: number;
  totalSpentLabel: string;
  people: { memberId: string; paidCents: number; owedCents: number; line: string }[];
  biggest: { title: string; amountCents: number; label: string } | null;
  checklistDone: number;
  checklistTotal: number;
  checklistLabel: string;
}

export function recapStats(input: {
  trip: Pick<Trip, "startDate" | "endDate" | "currency">;
  members: Member[];
  activities: { id: string }[];
  expenses: Expense[];
  checklist: { done: boolean }[];
}): RecapStats {
  const currency = input.trip.currency;
  const total = totalSpent(input.expenses);
  const biggest = biggestExpense(input.expenses);
  const checklistDone = input.checklist.filter((item) => item.done).length;
  const checklistTotal = input.checklist.length;
  return {
    dayCount: tripDays(input.trip.startDate, input.trip.endDate).length,
    activityCount: input.activities.length,
    totalSpentCents: total,
    totalSpentLabel: totalSpentSentence(total, currency),
    people: personRows(input.members, input.expenses).map((row) => ({
      memberId: row.member.id,
      paidCents: row.paidCents,
      owedCents: row.owedCents,
      line: personSpendSentence(row.member.displayName, row.paidCents, row.owedCents, currency),
    })),
    biggest: biggest
      ? {
          title: biggest.title,
          amountCents: biggest.amountCents,
          label: expenseMoneyLabel(biggest.title, biggest.amountCents, currency),
        }
      : null,
    checklistDone,
    checklistTotal,
    checklistLabel: checklistSentence(checklistDone, checklistTotal),
  };
}

function biggestExpense(expenses: Expense[]): Expense | null {
  return expenses.reduce<Expense | null>((best, expense) => {
    if (!best || expense.amountCents > best.amountCents) return expense;
    if (expense.amountCents === best.amountCents && expense.title.localeCompare(best.title) < 0) return expense;
    return best;
  }, null);
}

function checklistSentence(done: number, total: number): string {
  if (total === 0) return "No checklist items";
  const noun = total === 1 ? "item" : "items";
  return `${done} of ${total} checklist ${noun} done`;
}

export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function itineraryText(
  trip: Pick<Trip, "name" | "destination" | "startDate" | "endDate">,
  members: Pick<Member, "id" | "displayName">[],
  activities: Activity[],
): string {
  const lines = [trip.name, trip.destination, `${trip.startDate} to ${trip.endDate}`, ""];
  const sorted = activities
    .slice()
    .sort((a, b) => a.day.localeCompare(b.day) || a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title));
  if (sorted.length === 0) {
    lines.push("No activities yet.");
    return lines.join("\n");
  }
  let day = "";
  for (const activity of sorted) {
    if (activity.day !== day) {
      if (day) lines.push("");
      day = activity.day;
      lines.push(dayLabel(activity.day));
    }
    lines.push(`${activity.startTime}–${activity.endTime} ${activity.title}`);
    lines.push(`Location: ${locationLine(activity.location)}`);
    lines.push(`With: ${attendeeLine(activity.attendeeIds, members)}`);
  }
  return lines.join("\n");
}

export function tripJson(dump: TripDump): string {
  return JSON.stringify(
    {
      trip: dump.trip,
      members: dump.members,
      activities: dump.activities,
      expenses: dump.expenses,
      settlements: dump.settlements,
      checklist: dump.checklist,
      feed: dump.feed,
      polls: dump.polls,
    },
    null,
    2,
  );
}

export function exportFilename(name: string, ext: "json" | "txt" | "png"): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const base = slug || "trip";
  const suffix = ext === "txt" ? "-itinerary" : ext === "png" ? "-recap" : "";
  return `${base}${suffix}.${ext}`;
}
