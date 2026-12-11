import { createId } from "../../lib/ids";
import type {
  ChecklistRepository,
  FeedRepository,
  MemberRepository,
  TripRepository,
  VaultRepository,
} from "./types";
import type { MemoryStore } from "./memoryStore";
import {
  alive,
  onlyDefined,
  requireAlive,
  stampDelete,
  stampNew,
  touch,
  writeBack,
  type Clock,
} from "./rows";

export function memoryTrips(store: MemoryStore, clock: Clock): TripRepository {
  return {
    async insert(draft) {
      const row = { id: createId(), ...draft, budgetTargetCents: null, ...stampNew(clock()) };
      store.trips.push(row);
      return row;
    },
    async get(id) {
      return alive(store.trips).find((row) => row.id === id) ?? null;
    },
    async list() {
      return alive(store.trips)
        .slice()
        .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name));
    },
    async update(id, patch) {
      const current = requireAlive(store.trips, id, "trip");
      const next = touch({ ...current, ...onlyDefined(patch) }, clock());
      writeBack(store.trips, next);
      return next;
    },
    async remove(id) {
      const current = requireAlive(store.trips, id, "trip");
      writeBack(store.trips, stampDelete(current, clock()));
    },
  };
}

export function memoryMembers(store: MemoryStore, clock: Clock): MemberRepository {
  return {
    async insert(draft) {
      const row = { id: createId(), ...draft, ...stampNew(clock()) };
      store.members.push(row);
      return row;
    },
    async listByTrip(tripId) {
      return alive(store.members)
        .filter((row) => row.tripId === tripId)
        .sort((a, b) => a.displayName.localeCompare(b.displayName));
    },
    async update(id, patch) {
      const current = requireAlive(store.members, id, "member");
      const next = touch({ ...current, ...onlyDefined(patch) }, clock());
      writeBack(store.members, next);
      return next;
    },
    async remove(id) {
      const current = requireAlive(store.members, id, "member");
      writeBack(store.members, stampDelete(current, clock()));
    },
  };
}

export function memoryChecklist(store: MemoryStore, clock: Clock): ChecklistRepository {
  return {
    async insert(draft) {
      const row = { id: createId(), ...draft, ...stampNew(clock()) };
      store.checklist.push(row);
      return row;
    },
    async listByTrip(tripId) {
      return alive(store.checklist)
        .filter((row) => row.tripId === tripId)
        .sort(
          (a, b) =>
            a.group.localeCompare(b.group) || a.createdAt.localeCompare(b.createdAt),
        );
    },
    async update(id, patch) {
      const current = requireAlive(store.checklist, id, "checklist item");
      const next = touch({ ...current, ...onlyDefined(patch) }, clock());
      writeBack(store.checklist, next);
      return next;
    },
    async remove(id) {
      const current = requireAlive(store.checklist, id, "checklist item");
      writeBack(store.checklist, stampDelete(current, clock()));
    },
  };
}

export function memoryFeed(store: MemoryStore, clock: Clock): FeedRepository {
  return {
    async insert(draft) {
      const row = { id: createId(), ...draft, ...stampNew(clock()) };
      store.posts.push(row);
      return row;
    },
    async listByTrip(tripId) {
      return alive(store.posts)
        .filter((row) => row.tripId === tripId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async update(id, patch) {
      const current = requireAlive(store.posts, id, "feed post");
      const next = touch({ ...current, ...onlyDefined(patch) }, clock());
      writeBack(store.posts, next);
      return next;
    },
    async remove(id) {
      const current = requireAlive(store.posts, id, "feed post");
      writeBack(store.posts, stampDelete(current, clock()));
    },
  };
}

export function memoryVault(store: MemoryStore, clock: Clock): VaultRepository {
  return {
    async insert(draft) {
      const row = { id: createId(), ...draft, ...stampNew(clock()) };
      store.vault.push(row);
      return row;
    },
    async listByTrip(tripId) {
      return alive(store.vault)
        .filter((row) => row.tripId === tripId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async update(id, patch) {
      const current = requireAlive(store.vault, id, "vault item");
      const next = touch({ ...current, ...onlyDefined(patch) }, clock());
      writeBack(store.vault, next);
      return next;
    },
    async remove(id) {
      const current = requireAlive(store.vault, id, "vault item");
      writeBack(store.vault, stampDelete(current, clock()));
    },
  };
}
