import type {
  Activity,
  ChecklistItem,
  Expense,
  ExpenseShare,
  FeedPost,
  Member,
  VaultItem,
  Poll,
  PollOption,
  PollVote,
  Settlement,
  SyncMeta,
  Trip,
} from "../../domain";

export interface AttendeeRecord extends SyncMeta {
  activityId: string;
  memberId: string;
}

export interface MemoryStore {
  trips: Trip[];
  members: Member[];
  activities: Array<Omit<Activity, "attendeeIds">>;
  attendees: AttendeeRecord[];
  expenses: Array<Omit<Expense, "shares">>;
  shares: ExpenseShare[];
  checklist: ChecklistItem[];
  posts: FeedPost[];
  vault: VaultItem[];
  polls: Array<Omit<Poll, "options" | "votes">>;
  options: PollOption[];
  votes: PollVote[];
  settlements: Settlement[];
}

export function createMemoryStore(): MemoryStore {
  return {
    trips: [],
    members: [],
    activities: [],
    attendees: [],
    expenses: [],
    shares: [],
    checklist: [],
    posts: [],
    vault: [],
    polls: [],
    options: [],
    votes: [],
    settlements: [],
  };
}
