import { createMemoryStore } from "./memoryStore";
import { memoryChecklist, memoryFeed, memoryMembers, memoryTrips } from "./memoryPeople";
import { memoryActivities, memoryExpenses, memoryPolls } from "./memoryPlans";
import { systemClock, type Clock } from "./rows";
import { sqliteActivities } from "./sqliteActivities";
import { sqliteExpenses } from "./sqliteExpenses";
import { sqliteFeed } from "./sqliteFeed";
import { sqliteChecklist, sqliteMembers, sqliteTrips } from "./sqlitePeople";
import { sqlitePolls } from "./sqlitePolls";
import type { Repositories, SqlExecutor } from "./types";

export function createMemoryRepositories(clock: Clock = systemClock): Repositories {
  const store = createMemoryStore();
  return {
    trips: memoryTrips(store, clock),
    members: memoryMembers(store, clock),
    activities: memoryActivities(store, clock),
    expenses: memoryExpenses(store, clock),
    checklist: memoryChecklist(store, clock),
    feed: memoryFeed(store, clock),
    polls: memoryPolls(store, clock),
  };
}

export function createSqliteRepositories(
  db: SqlExecutor,
  clock: Clock = systemClock,
): Repositories {
  return {
    trips: sqliteTrips(db, clock),
    members: sqliteMembers(db, clock),
    activities: sqliteActivities(db, clock),
    expenses: sqliteExpenses(db, clock),
    checklist: sqliteChecklist(db, clock),
    feed: sqliteFeed(db, clock),
    polls: sqlitePolls(db, clock),
  };
}

export type { Repositories, SqlExecutor, SqlValue } from "./types";
export { NotFoundError } from "./rows";
