import type { Member, Trip, ValidationIssue } from "../domain";
import { canChangeStatus, nextTripStatus, transitionStatus } from "../domain/lifecycle";
import { unusedInviteCode } from "../lib/inviteCode";
import { nameSchema } from "../lib/fields";
import { parseWith } from "../lib/parse";
import { err, ok, type Result } from "../lib/result";
import type { Repositories } from "../data/repositories";
import { validateTrip } from "./validateTrip";

export interface NewTripInput {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: string;
  coverEmoji: string;
  displayName: string;
}

export interface TripDetail {
  trip: Trip;
  members: Member[];
}

const MEMBER_COLORS = ["teal", "amber", "violet", "rose"] as const;

export async function insertCreatedTrip(
  repos: Repositories,
  input: NewTripInput,
): Promise<Result<Trip, ValidationIssue[]>> {
  const semantic = await validateTrip({ startDate: input.startDate, endDate: input.endDate });
  if (!semantic.ok) return semantic;
  try {
    const taken = new Set((await repos.trips.list()).map((trip) => trip.inviteCode));
    const trip = await repos.trips.insert({
      name: input.name,
      destination: input.destination,
      startDate: input.startDate,
      endDate: input.endDate,
      currency: input.currency,
      status: "planning",
      inviteCode: unusedInviteCode(taken),
      coverEmoji: input.coverEmoji,
    });
    try {
      await repos.members.insert({
        tripId: trip.id,
        displayName: input.displayName,
        role: "organizer",
        colorToken: "teal",
        isMe: true,
      });
    } catch (error) {
      await repos.trips.remove(trip.id);
      return err([saveIssue("Could not save the organizer.", error)]);
    }
    return ok(trip);
  } catch (error) {
    return err([saveIssue("Could not save the trip.", error)]);
  }
}

export async function readTrip(repos: Repositories, tripId: string): Promise<TripDetail | null> {
  const trip = await repos.trips.get(tripId);
  if (!trip) return null;
  const members = await repos.members.listByTrip(tripId);
  return { trip, members };
}

/** First prompt wins; later trips reuse the newest name stored on an is_me member. */
export async function findMyDisplayName(repos: Repositories): Promise<string | null> {
  let found: { name: string; updatedAt: string } | null = null;
  for (const trip of await repos.trips.list()) {
    for (const member of await repos.members.listByTrip(trip.id)) {
      if (!member.isMe || !member.displayName.trim()) continue;
      if (!found || member.updatedAt > found.updatedAt) {
        found = { name: member.displayName, updatedAt: member.updatedAt };
      }
    }
  }
  return found?.name ?? null;
}

export async function addTraveler(
  repos: Repositories,
  tripId: string,
  name: string,
): Promise<Result<Member, string>> {
  const parsed = parseWith(nameSchema, name);
  if (!parsed.ok) return err(parsed.error[0]?.message ?? "Enter a name");
  const trip = await repos.trips.get(tripId);
  if (!trip) return err("That trip is not on this phone.");
  const members = await repos.members.listByTrip(tripId);
  try {
    const member = await repos.members.insert({
      tripId,
      displayName: parsed.value,
      role: "traveler",
      colorToken: MEMBER_COLORS[members.length % MEMBER_COLORS.length] ?? "teal",
      isMe: false,
    });
    return ok(member);
  } catch (error) {
    return err(failure("Could not add the traveler.", error));
  }
}

export async function renameMember(
  repos: Repositories,
  tripId: string,
  memberId: string,
  name: string,
): Promise<Result<Member, string>> {
  const parsed = parseWith(nameSchema, name);
  if (!parsed.ok) return err(parsed.error[0]?.message ?? "Enter a name");
  const members = await repos.members.listByTrip(tripId);
  if (!members.some((member) => member.id === memberId)) {
    return err("That traveler is not on this trip.");
  }
  try {
    return ok(await repos.members.update(memberId, { displayName: parsed.value }));
  } catch (error) {
    return err(failure("Could not rename the traveler.", error));
  }
}

export async function removeTraveler(
  repos: Repositories,
  tripId: string,
  memberId: string,
): Promise<Result<void, string>> {
  const members = await repos.members.listByTrip(tripId);
  const member = members.find((item) => item.id === memberId);
  if (!member) return err("That traveler is not on this trip.");
  if (member.role === "organizer" || member.isMe) return err("The organizer stays on the trip.");
  try {
    await repos.members.remove(memberId);
    return ok(undefined);
  } catch (error) {
    return err(failure("Could not remove the traveler.", error));
  }
}

export async function advanceTrip(repos: Repositories, tripId: string): Promise<Result<Trip, string>> {
  const detail = await readTrip(repos, tripId);
  if (!detail) return err("That trip is not on this phone.");
  const me = detail.members.find((member) => member.isMe);
  if (!canChangeStatus(me)) return err("Only the organizer can start or complete the trip.");
  const next = nextTripStatus(detail.trip.status);
  if (!next) return err("A completed trip stays completed.");
  const moved = transitionStatus(detail.trip.status, next);
  if (!moved.ok) return moved;
  try {
    return ok(await repos.trips.update(tripId, { status: moved.value }));
  } catch (error) {
    return err(failure("Could not update the trip.", error));
  }
}

function saveIssue(message: string, error: unknown): ValidationIssue {
  return { field: "form", code: "save", message: failure(message, error) };
}

function failure(message: string, error: unknown): string {
  const detail = error instanceof Error ? error.message : "Unknown error";
  return `${message} ${detail}`;
}
