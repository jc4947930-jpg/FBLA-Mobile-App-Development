import type { Repositories } from "../data/repositories";
import type { Activity, ChecklistItem, FeedPost, MemberRole, Trip, VaultItem } from "../domain";
import { fromPromise, type Result } from "../lib/result";
import { getRepositories } from "./trips";
import { visibleVault } from "./vault";

export interface SearchHit {
  id: string;
  label: string;
}

export interface GroupedSearch {
  activities: SearchHit[];
  checklist: SearchHit[];
  feed: SearchHit[];
  vault: SearchHit[];
}

export function emptySearch(): GroupedSearch {
  return { activities: [], checklist: [], feed: [], vault: [] };
}

function matches(query: string, text: string): boolean {
  return text.toLocaleLowerCase().includes(query);
}

/** Labels only. Confirmation text stays off the results, and travelers never see organizer-only labels. */
export function searchTrip(
  rawQuery: string,
  role: MemberRole | undefined,
  activities: Activity[],
  checklist: ChecklistItem[],
  posts: FeedPost[],
  vault: VaultItem[],
): GroupedSearch {
  const query = rawQuery.trim().toLocaleLowerCase();
  if (!query) return emptySearch();
  return {
    activities: activities
      .filter((item) => matches(query, `${item.title} ${item.location} ${item.notes}`))
      .map((item) => ({ id: item.id, label: item.location ? `${item.title} — ${item.location}` : item.title })),
    checklist: checklist
      .filter((item) => matches(query, item.text))
      .map((item) => ({ id: item.id, label: item.text })),
    feed: posts.filter((item) => matches(query, item.body)).map((item) => ({ id: item.id, label: item.body })),
    vault: visibleVault(vault, role)
      .filter((item) => matches(query, item.label))
      .map((item) => ({ id: item.id, label: item.label })),
  };
}

export interface SearchSnapshot {
  trip: Trip;
  role: MemberRole | undefined;
  activities: Activity[];
  checklist: ChecklistItem[];
  posts: FeedPost[];
  vault: VaultItem[];
}

export async function loadSearch(tripId: string): Promise<Result<SearchSnapshot | null, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(readSearch(ready.value, tripId), "Could not search this trip.");
}

async function readSearch(repos: Repositories, tripId: string): Promise<SearchSnapshot | null> {
  const trip = await repos.trips.get(tripId);
  if (!trip) return null;
  const [members, activities, checklist, posts, vault] = await Promise.all([
    repos.members.listByTrip(tripId),
    repos.activities.listByTrip(tripId),
    repos.checklist.listByTrip(tripId),
    repos.feed.listByTrip(tripId),
    repos.vault.listByTrip(tripId),
  ]);
  const role = members.find((member) => member.isMe)?.role;
  return { trip, role, activities, checklist, posts, vault: visibleVault(vault, role) };
}
