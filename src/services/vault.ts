import type { Repositories } from "../data/repositories";
import type {
  Member,
  MemberRole,
  Trip,
  VaultDraft,
  VaultItem,
  VaultVisibility,
} from "../domain";
import { err, fromPromise, type Result } from "../lib/result";
import { getRepositories } from "./trips";

export function visibleVault(items: VaultItem[], role: MemberRole | undefined): VaultItem[] {
  if (role === "organizer") return items;
  return items.filter((item) => item.visibility === "all");
}

export function organizerVaultIssue(visibility: VaultVisibility, role: MemberRole | undefined): string | null {
  if (visibility !== "organizer" || role === "organizer") return null;
  return "Only an organizer can hide an item from the group";
}

export function visibilityLabel(visibility: VaultVisibility): string {
  return visibility === "organizer" ? "Organizers only" : "Everyone";
}

export interface VaultSnapshot {
  trip: Trip;
  members: Member[];
  role: MemberRole | undefined;
  items: VaultItem[];
}

export async function loadVault(tripId: string): Promise<Result<VaultSnapshot | null, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(readVault(ready.value, tripId), "Could not load the vault.");
}

async function readVault(repos: Repositories, tripId: string): Promise<VaultSnapshot | null> {
  const trip = await repos.trips.get(tripId);
  if (!trip) return null;
  const [members, items] = await Promise.all([
    repos.members.listByTrip(tripId),
    repos.vault.listByTrip(tripId),
  ]);
  const role = members.find((member) => member.isMe)?.role;
  // Drop organizer-only rows before they reach the screen for a traveler.
  return { trip, members, role, items: visibleVault(items, role) };
}

export async function createVaultItem(draft: VaultDraft): Promise<Result<VaultItem, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  const members = await fromPromise(
    ready.value.members.listByTrip(draft.tripId),
    "Could not read the travelers.",
  );
  if (!members.ok) return members;
  const me = members.value.find((member) => member.isMe);
  const issue = organizerVaultIssue(draft.visibility, me?.role);
  if (issue) return err(issue);
  return fromPromise(ready.value.vault.insert(draft), "Could not save that.");
}

export async function deleteVaultItem(id: string): Promise<Result<void, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(ready.value.vault.remove(id), "Could not delete that.");
}
