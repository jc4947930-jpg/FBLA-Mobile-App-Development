import type { Repositories } from "../data/repositories";
import type { Activity, ChecklistItem, Expense, FeedPost, Member, Poll, Settlement, Trip } from "../domain";
import { err, fromPromise, type Result } from "../lib/result";
import { isTauriRuntime } from "./runtime";
import { getRepositories } from "./trips";

export interface TripDump {
  trip: Trip;
  members: Member[];
  activities: Activity[];
  expenses: Expense[];
  settlements: Settlement[];
  checklist: ChecklistItem[];
  feed: FeedPost[];
  polls: Poll[];
}

export async function loadRecap(tripId: string): Promise<Result<TripDump | null, string>> {
  if (!isTauriRuntime()) return err("Open Tagalong on the phone to open the recap.");
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(readRecap(ready.value, tripId), "Could not load the recap.");
}

async function readRecap(repos: Repositories, tripId: string): Promise<TripDump | null> {
  const trip = await repos.trips.get(tripId);
  if (!trip) return null;
  const [members, activities, expenses, settlements, checklist, feed, polls] = await Promise.all([
    repos.members.listByTrip(tripId),
    repos.activities.listByTrip(tripId),
    repos.expenses.listByTrip(tripId),
    repos.settlements.listByTrip(tripId),
    repos.checklist.listByTrip(tripId),
    repos.feed.listByTrip(tripId),
    repos.polls.listByTrip(tripId),
  ]);
  return { trip, members, activities, expenses, settlements, checklist, feed, polls };
}
