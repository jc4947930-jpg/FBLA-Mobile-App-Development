import type {
  Activity,
  ActivityDraft,
  ActivityPatch,
  ChecklistDraft,
  ChecklistItem,
  ChecklistPatch,
  Expense,
  ExpenseDraft,
  ExpensePatch,
  Settlement,
  SettlementDraft,
  FeedDraft,
  FeedPatch,
  FeedPost,
  Member,
  VaultDraft,
  VaultItem,
  VaultPatch,
  MemberDraft,
  MemberPatch,
  Poll,
  PollDraft,
  PollVote,
  Trip,
  TripDraft,
  TripPatch,
  VoteDraft,
} from "../../domain";

export type SqlValue = string | number | null;

export interface SqlStatement {
  sql: string;
  params: SqlValue[];
}

export interface SqlExecutor {
  execute(sql: string, params?: SqlValue[]): Promise<{ rowsAffected: number }>;
  select(sql: string, params?: SqlValue[]): Promise<Array<Record<string, unknown>>>;
  /** Several writes on one connection. The expense row and its shares use this. */
  transact(statements: SqlStatement[]): Promise<void>;
}

export interface TripRepository {
  insert(draft: TripDraft): Promise<Trip>;
  get(id: string): Promise<Trip | null>;
  list(): Promise<Trip[]>;
  update(id: string, patch: TripPatch): Promise<Trip>;
  remove(id: string): Promise<void>;
}

export interface MemberRepository {
  insert(draft: MemberDraft): Promise<Member>;
  listByTrip(tripId: string): Promise<Member[]>;
  update(id: string, patch: MemberPatch): Promise<Member>;
  remove(id: string): Promise<void>;
}

export interface ActivityRepository {
  insert(draft: ActivityDraft): Promise<Activity>;
  listByTrip(tripId: string): Promise<Activity[]>;
  update(id: string, patch: ActivityPatch): Promise<Activity>;
  remove(id: string): Promise<void>;
}

export interface ExpenseRepository {
  insert(draft: ExpenseDraft): Promise<Expense>;
  listByTrip(tripId: string): Promise<Expense[]>;
  update(id: string, patch: ExpensePatch): Promise<Expense>;
  remove(id: string): Promise<void>;
}

export interface SettlementRepository {
  insert(draft: SettlementDraft): Promise<Settlement>;
  listByTrip(tripId: string): Promise<Settlement[]>;
}

export interface ChecklistRepository {
  insert(draft: ChecklistDraft): Promise<ChecklistItem>;
  listByTrip(tripId: string): Promise<ChecklistItem[]>;
  update(id: string, patch: ChecklistPatch): Promise<ChecklistItem>;
  remove(id: string): Promise<void>;
}

export interface FeedRepository {
  insert(draft: FeedDraft): Promise<FeedPost>;
  listByTrip(tripId: string): Promise<FeedPost[]>;
  update(id: string, patch: FeedPatch): Promise<FeedPost>;
  remove(id: string): Promise<void>;
}

export interface PollRepository {
  insert(draft: PollDraft): Promise<Poll>;
  listByTrip(tripId: string): Promise<Poll[]>;
  vote(draft: VoteDraft): Promise<PollVote>;
  remove(id: string): Promise<void>;
}

export interface VaultRepository {
  insert(draft: VaultDraft): Promise<VaultItem>;
  listByTrip(tripId: string): Promise<VaultItem[]>;
  update(id: string, patch: VaultPatch): Promise<VaultItem>;
  remove(id: string): Promise<void>;
}

export interface Repositories {
  trips: TripRepository;
  members: MemberRepository;
  activities: ActivityRepository;
  expenses: ExpenseRepository;
  settlements: SettlementRepository;
  checklist: ChecklistRepository;
  feed: FeedRepository;
  polls: PollRepository;
  vault: VaultRepository;
}
