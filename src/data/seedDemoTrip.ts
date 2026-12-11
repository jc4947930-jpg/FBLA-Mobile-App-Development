import type { MemberRole, SplitMode, Trip } from "../domain";
import type { Repositories } from "./repositories";

export const DEMO_TRIP_NAME = "Colorado Spring Break";

export interface SeedResult {
  trip: Trip;
  created: boolean;
}

type Who = "alex" | "sam" | "jordan" | "riley";

const ROSTER: Array<{
  key: Who;
  displayName: string;
  role: MemberRole;
  colorToken: string;
  isMe: boolean;
}> = [
  { key: "alex", displayName: "Alex Rivera", role: "organizer", colorToken: "teal", isMe: true },
  { key: "sam", displayName: "Sam Patel", role: "traveler", colorToken: "amber", isMe: false },
  { key: "jordan", displayName: "Jordan Lee", role: "traveler", colorToken: "violet", isMe: false },
  { key: "riley", displayName: "Riley Chen", role: "traveler", colorToken: "rose", isMe: false },
];

/**
 * Jordan is on both Tuesday morning plans. 10:00–12:00 overlaps 11:00–12:30.
 * Every other pair only touches or is on a different day, so the demo has one conflict.
 */
const ACTIVITIES: Array<{
  day: string;
  start: string;
  end: string;
  title: string;
  location: string;
  who: Who[];
  est: number | null;
  by: Who;
}> = [
  { day: "2027-03-15", start: "09:00", end: "11:00", title: "Garden of the Gods walk", location: "Garden of the Gods", who: ["alex", "sam", "jordan", "riley"], est: 0, by: "alex" },
  { day: "2027-03-15", start: "12:00", end: "13:30", title: "Lunch in Manitou Springs", location: "Manitou Springs", who: ["alex", "sam", "jordan", "riley"], est: 7280, by: "alex" },
  { day: "2027-03-15", start: "15:00", end: "17:00", title: "Cave of the Winds", location: "Cave of the Winds", who: ["alex", "sam"], est: 5600, by: "alex" },
  { day: "2027-03-16", start: "10:00", end: "12:00", title: "Pikes Peak hike", location: "Pikes Peak", who: ["jordan", "riley"], est: 1500, by: "jordan" },
  { day: "2027-03-16", start: "11:00", end: "12:30", title: "Manitou Incline", location: "Manitou Incline", who: ["jordan", "alex"], est: null, by: "jordan" },
  { day: "2027-03-16", start: "14:00", end: "16:00", title: "Old Colorado City", location: "Old Colorado City", who: ["alex", "sam", "jordan", "riley"], est: null, by: "sam" },
  { day: "2027-03-17", start: "09:30", end: "11:30", title: "Seven Falls", location: "Seven Falls", who: ["sam", "riley"], est: 2000, by: "sam" },
  { day: "2027-03-17", start: "13:00", end: "15:00", title: "Pack and head home", location: "Colorado Springs", who: ["alex", "sam", "jordan", "riley"], est: null, by: "alex" },
];

const EXPENSES: Array<{
  title: string;
  amountCents: number;
  payer: Who;
  expenseDate: string;
  category: string;
  splitMode: SplitMode;
  shares: Array<[Who, number]>;
}> = [
  { title: "Gas to the Springs", amountCents: 8640, payer: "alex", expenseDate: "2027-03-15", category: "Transport", splitMode: "percent", shares: [["alex", 3456], ["sam", 1728], ["jordan", 1728], ["riley", 1728]] },
  { title: "Garden parking", amountCents: 2000, payer: "sam", expenseDate: "2027-03-15", category: "Activities", splitMode: "equal", shares: [["alex", 500], ["sam", 500], ["jordan", 500], ["riley", 500]] },
  { title: "Manitou lunch", amountCents: 7280, payer: "jordan", expenseDate: "2027-03-15", category: "Food", splitMode: "equal", shares: [["alex", 1820], ["sam", 1820], ["jordan", 1820], ["riley", 1820]] },
  { title: "Cave tickets", amountCents: 5600, payer: "alex", expenseDate: "2027-03-15", category: "Activities", splitMode: "custom", shares: [["alex", 2800], ["sam", 2800]] },
  { title: "Hostel night", amountCents: 18000, payer: "riley", expenseDate: "2027-03-15", category: "Lodging", splitMode: "equal", shares: [["alex", 4500], ["sam", 4500], ["jordan", 4500], ["riley", 4500]] },
  { title: "Groceries", amountCents: 4532, payer: "sam", expenseDate: "2027-03-16", category: "Food", splitMode: "equal", shares: [["alex", 1133], ["sam", 1133], ["jordan", 1133], ["riley", 1133]] },
  { title: "Pikes Peak pass", amountCents: 1500, payer: "jordan", expenseDate: "2027-03-16", category: "Activities", splitMode: "custom", shares: [["jordan", 750], ["riley", 750]] },
  { title: "Drive-home snacks", amountCents: 1248, payer: "alex", expenseDate: "2027-03-17", category: "Food", splitMode: "equal", shares: [["alex", 312], ["sam", 312], ["jordan", 312], ["riley", 312]] },
];

/** A second tap returns the existing trip so the judge demo is not duplicated. */
export async function seedDemoTrip(repos: Repositories): Promise<SeedResult> {
  const existing = (await repos.trips.list()).find((trip) => trip.name === DEMO_TRIP_NAME);
  if (existing) return { trip: existing, created: false };

  const trip = await repos.trips.insert({
    name: DEMO_TRIP_NAME,
    destination: "Colorado Springs, CO",
    startDate: "2027-03-15",
    endDate: "2027-03-17",
    currency: "USD",
    status: "planning",
    inviteCode: "PEAK27",
    coverEmoji: "⛰️",
  });

  const ids = new Map<Who, string>();
  for (const person of ROSTER) {
    const member = await repos.members.insert({
      tripId: trip.id,
      displayName: person.displayName,
      role: person.role,
      colorToken: person.colorToken,
      isMe: person.isMe,
    });
    ids.set(person.key, member.id);
  }
  const id = (who: Who): string => {
    const memberId = ids.get(who);
    if (!memberId) throw new Error(`missing demo member ${who}`);
    return memberId;
  };

  for (const activity of ACTIVITIES) {
    await repos.activities.insert({
      tripId: trip.id,
      day: activity.day,
      startTime: activity.start,
      endTime: activity.end,
      title: activity.title,
      location: activity.location,
      notes: "",
      estCostCents: activity.est,
      createdBy: id(activity.by),
      attendeeIds: activity.who.map(id),
    });
  }

  for (const expense of EXPENSES) {
    await repos.expenses.insert({
      tripId: trip.id,
      title: expense.title,
      amountCents: expense.amountCents,
      currency: "USD",
      paidByMemberId: id(expense.payer),
      expenseDate: expense.expenseDate,
      category: expense.category,
      splitMode: expense.splitMode,
      shares: expense.shares.map(([who, shareCents]) => ({ memberId: id(who), shareCents })),
    });
  }

  const checklist = [
    ["Jacket", "packing", "alex", true],
    ["Hiking shoes", "packing", "jordan", false],
    ["Sunscreen", "packing", null, false],
    ["Snacks", "packing", "sam", true],
    ["Book the hostel", "todo", "riley", true],
    ["Confirm the Pikes Peak reservation", "todo", "alex", false],
  ] as const;
  for (const [text, group, assignee, done] of checklist) {
    await repos.checklist.insert({
      tripId: trip.id,
      text,
      group,
      assigneeMemberId: assignee ? id(assignee) : null,
      done,
    });
  }

  const posts = [
    ["alex", "announcement", "Colorado Spring Break is on. We leave March 15."],
    ["sam", "update", "I can drive Friday morning."],
    ["jordan", "update", "Bringing a cooler."],
    ["alex", "announcement", "Hostel is booked for two nights."],
    ["riley", "update", "Added sunscreen to the packing list."],
  ] as const;
  for (const [author, kind, body] of posts) {
    await repos.feed.insert({
      tripId: trip.id,
      authorMemberId: id(author),
      kind,
      body,
    });
  }

  const vault = [
    ["Hostel confirmation", "PEAK-2048", "all"],
    ["Cabin address", "12 Ruxton Ave, Manitou Springs", "organizer"],
  ] as const;
  for (const [label, body, visibility] of vault) {
    await repos.vault.insert({
      tripId: trip.id,
      label,
      bodyEncrypted: body,
      visibility,
    });
  }

  return { trip, created: true };
}
