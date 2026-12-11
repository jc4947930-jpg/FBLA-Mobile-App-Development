import type { Repositories } from "../data/repositories";
import type { Activity, Member, Trip } from "../domain";
import { err, fromPromise, type Result } from "../lib/result";
import { isTauriRuntime } from "./runtime";
import { getRepositories } from "./trips";

export interface TodaySnapshot {
  trip: Trip;
  members: Member[];
  activities: Activity[];
}

export async function loadToday(tripId: string): Promise<Result<TodaySnapshot | null, string>> {
  if (!isTauriRuntime()) return err("Open Tagalong on the phone to open today.");
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(readToday(ready.value, tripId), "Could not load today.");
}

async function readToday(repos: Repositories, tripId: string): Promise<TodaySnapshot | null> {
  const trip = await repos.trips.get(tripId);
  if (!trip) return null;
  const [members, activities] = await Promise.all([
    repos.members.listByTrip(tripId),
    repos.activities.listByTrip(tripId),
  ]);
  return { trip, members, activities };
}

