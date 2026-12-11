import { openDatabase } from "../data/db";
import { createSqliteRepositories, type Repositories } from "../data/repositories";
import { seedDemoTrip, type SeedResult } from "../data/seedDemoTrip";
import type { Member, Trip, ValidationIssue } from "../domain";
import { err, fromPromise, ok, type Result } from "../lib/result";
import { isTauriRuntime } from "./runtime";
import {
  addTraveler,
  advanceTrip,
  findMyDisplayName,
  insertCreatedTrip,
  readTrip,
  removeTraveler,
  renameMember,
  type NewTripInput,
  type TripDetail,
} from "./tripWorkflow";

export type { NewTripInput };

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

const PHONE_ONLY = "Open Tagalong on the phone to save this trip.";

export async function createTrip(input: NewTripInput): Promise<Result<Trip, ValidationIssue[]>> {
  if (!isTauriRuntime()) return err([{ field: "form", code: "database", message: PHONE_ONLY }]);
  const ready = await getRepositories();
  if (!ready.ok) return err([{ field: "form", code: "database", message: ready.error }]);
  return insertCreatedTrip(ready.value, input);
}

export async function loadTrip(tripId: string): Promise<Result<TripDetail | null, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(readTrip(ready.value, tripId), "Could not read the trip.");
}

export async function lookupOrganizerName(): Promise<Result<string | null, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(findMyDisplayName(ready.value), "Could not read your name.");
}

export async function saveTraveler(tripId: string, name: string): Promise<Result<Member, string>> {
  return withRepos((repos) => addTraveler(repos, tripId, name));
}

export async function saveMemberName(
  tripId: string,
  memberId: string,
  name: string,
): Promise<Result<Member, string>> {
  return withRepos((repos) => renameMember(repos, tripId, memberId, name));
}

export async function deleteTraveler(tripId: string, memberId: string): Promise<Result<void, string>> {
  return withRepos((repos) => removeTraveler(repos, tripId, memberId));
}

export async function startOrCompleteTrip(tripId: string): Promise<Result<Trip, string>> {
  return withRepos((repos) => advanceTrip(repos, tripId));
}

function withRepos<T>(run: (repos: Repositories) => Promise<Result<T, string>>): Promise<Result<T, string>> {
  if (!isTauriRuntime()) return Promise.resolve(err(PHONE_ONLY));
  return getRepositories().then((ready) => (ready.ok ? run(ready.value) : ready));
}
