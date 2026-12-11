import { openDatabase } from "../data/db";
import { createSqliteRepositories, type Repositories } from "../data/repositories";
import { seedDemoTrip, type SeedResult } from "../data/seedDemoTrip";
import type { Trip } from "../domain";
import { fromPromise, ok, type Result } from "../lib/result";

let repos: Repositories | null = null;

export async function getRepositories(): Promise<Result<Repositories, string>> {
  if (repos) return ok(repos);
  const opened = await openDatabase();
  if (!opened.ok) return opened;
  repos = createSqliteRepositories(opened.value);
  return ok(repos);
}

export async function listTrips(): Promise<Result<Trip[], string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(ready.value.trips.list(), "Could not read trips.");
}

export async function loadDemoTrip(): Promise<Result<SeedResult, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(seedDemoTrip(ready.value), "Could not load the demo trip.");
}
