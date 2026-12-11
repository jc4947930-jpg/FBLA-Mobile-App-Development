import type { Repositories } from "../data/repositories";
import type { ChecklistDraft, ChecklistItem, ChecklistPatch, Member, Trip } from "../domain";
import { err, fromPromise, type Result } from "../lib/result";
import { getRepositories } from "./trips";

export function checklistPercent(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((done / total) * 100);
}

export function mineOnly(items: ChecklistItem[], memberId: string): ChecklistItem[] {
  return items.filter((item) => item.assigneeMemberId === memberId);
}

export function assigneeIssue(assigneeMemberId: string | null, memberIds: readonly string[]): string | null {
  if (assigneeMemberId === null || memberIds.includes(assigneeMemberId)) return null;
  return "Choose a person on this trip";
}

export interface ChecklistSnapshot {
  trip: Trip;
  members: Member[];
  items: ChecklistItem[];
}

export async function loadChecklist(tripId: string): Promise<Result<ChecklistSnapshot | null, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(readChecklist(ready.value, tripId), "Could not load the checklist.");
}

async function readChecklist(repos: Repositories, tripId: string): Promise<ChecklistSnapshot | null> {
  const trip = await repos.trips.get(tripId);
  if (!trip) return null;
  const [members, items] = await Promise.all([
    repos.members.listByTrip(tripId),
    repos.checklist.listByTrip(tripId),
  ]);
  return { trip, members, items };
}

export async function createChecklistItem(draft: ChecklistDraft): Promise<Result<ChecklistItem, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  const members = await fromPromise(
    ready.value.members.listByTrip(draft.tripId),
    "Could not read the travelers.",
  );
  if (!members.ok) return members;
  const issue = assigneeIssue(
    draft.assigneeMemberId,
    members.value.map((member) => member.id),
  );
  if (issue) return err(issue);
  return fromPromise(ready.value.checklist.insert(draft), "Could not add the item.");
}

export async function updateChecklistItem(
  id: string,
  tripId: string,
  patch: ChecklistPatch,
): Promise<Result<ChecklistItem, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  if (patch.assigneeMemberId) {
    const members = await fromPromise(ready.value.members.listByTrip(tripId), "Could not read the travelers.");
    if (!members.ok) return members;
    const issue = assigneeIssue(
      patch.assigneeMemberId,
      members.value.map((member) => member.id),
    );
    if (issue) return err(issue);
  }
  return fromPromise(ready.value.checklist.update(id, patch), "Could not save the item.");
}

export async function deleteChecklistItem(id: string): Promise<Result<void, string>> {
  const ready = await getRepositories();
  if (!ready.ok) return ready;
  return fromPromise(ready.value.checklist.remove(id), "Could not delete the item.");
}
