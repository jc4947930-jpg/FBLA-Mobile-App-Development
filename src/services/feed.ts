import { formatDistance } from "date-fns";
import type { Repositories } from "../data/repositories";
import type { FeedDraft, FeedKind, FeedPost, Member, MemberRole, Trip } from "../domain";
import { err, fromPromise, type Result } from "../lib/result";
import { getRepositories } from "./trips";

export const QUICK_UPDATES = ["Running 10 min late", "At the meeting spot"] as const;

export function relativeTime(iso: string, now: Date): string {
  const posted = new Date(iso);
  if (Number.isNaN(posted.getTime())) return "just now";
  return formatDistance(posted, now, { addSuffix: true });
}

export function announcementIssue(kind: FeedKind, role: MemberRole | undefined): string | null {
  if (kind !== "announcement" || role === "organizer") return null;
  return "Only an organizer can post an announcement";
}

export function feedKindLabel(kind: FeedKind): string {
  if (kind === "announcement") return "Announcement";
  if (kind === "poll_ref") return "Poll";
  return "Update";
}

export interface FeedSnapshot {
  trip: Trip;
  members: Member[];
  posts: FeedPost[];
}

export async function loadFeed(tripId: string): Promise<Result<FeedSnapshot | null, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(readFeed(ready.value, tripId), "Could not load the feed.");
}

async function readFeed(repos: Repositories, tripId: string): Promise<FeedSnapshot | null> {
  const trip = await repos.trips.get(tripId);
  if (!trip) return null;
  const [members, posts] = await Promise.all([
    repos.members.listByTrip(tripId),
    repos.feed.listByTrip(tripId),
  ]);
  return { trip, members, posts };
}

export async function createFeedPost(draft: FeedDraft): Promise<Result<FeedPost, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  const members = await fromPromise(
    ready.value.members.listByTrip(draft.tripId),
    "Could not read the travelers.",
  );
  if (!members.ok) return members;
  const author = members.value.find((member) => member.id === draft.authorMemberId);
  const issue = announcementIssue(draft.kind, author?.role);
  if (issue) return err(issue);
  return fromPromise(ready.value.feed.insert(draft), "Could not post that.");
}

export async function deleteFeedPost(id: string): Promise<Result<void, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(ready.value.feed.remove(id), "Could not delete the post.");
}
