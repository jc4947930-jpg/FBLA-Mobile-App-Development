export interface ValidationIssue {
  field: string;
  code: string;
  message: string;
}

export interface SyncMeta {
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  dirty: boolean;
}

export type TripStatus = "planning" | "active" | "completed";
export type MemberRole = "organizer" | "traveler";
export type SplitMode = "equal" | "custom" | "percent";
export type ChecklistGroup = "packing" | "todo";
export type FeedKind = "announcement" | "update" | "poll_ref";
export type VaultVisibility = "all" | "organizer";

export interface TripDraft {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: string;
  status: TripStatus;
  inviteCode: string;
  coverEmoji: string;
}

export interface Trip extends TripDraft, SyncMeta {
  id: string;
  budgetTargetCents: number | null;
}

export type TripPatch = Partial<TripDraft> & { budgetTargetCents?: number | null };

export interface MemberDraft {
  tripId: string;
  displayName: string;
  role: MemberRole;
  colorToken: string;
  isMe: boolean;
}

export interface Member extends MemberDraft, SyncMeta {
  id: string;
}

export type MemberPatch = Partial<Omit<MemberDraft, "tripId">>;

export interface ActivityDraft {
  tripId: string;
  day: string;
  startTime: string;
  endTime: string;
  title: string;
  location: string;
  notes: string;
  estCostCents: number | null;
  createdBy: string;
  attendeeIds: string[];
}

export interface Activity extends ActivityDraft, SyncMeta {
  id: string;
}

export type ActivityPatch = Partial<Omit<ActivityDraft, "tripId">>;

export interface ShareDraft {
  memberId: string;
  shareCents: number;
}

export interface ExpenseShare extends ShareDraft, SyncMeta {
  expenseId: string;
}

export interface ExpenseDraft {
  tripId: string;
  title: string;
  amountCents: number;
  currency: string;
  paidByMemberId: string;
  expenseDate: string;
  category: string;
  splitMode: SplitMode;
  shares: ShareDraft[];
}

export interface Expense extends Omit<ExpenseDraft, "shares">, SyncMeta {
  id: string;
  shares: ExpenseShare[];
}

export type ExpensePatch = Partial<Omit<ExpenseDraft, "tripId">>;

export interface ChecklistDraft {
  tripId: string;
  text: string;
  group: ChecklistGroup;
  assigneeMemberId: string | null;
  done: boolean;
}

export interface ChecklistItem extends ChecklistDraft, SyncMeta {
  id: string;
}

export type ChecklistPatch = Partial<Omit<ChecklistDraft, "tripId">>;

export interface FeedDraft {
  tripId: string;
  authorMemberId: string;
  kind: FeedKind;
  body: string;
}

export interface FeedPost extends FeedDraft, SyncMeta {
  id: string;
}

export type FeedPatch = Partial<Omit<FeedDraft, "tripId">>;

export interface PollOptionDraft {
  label: string;
  activityDraftJson: string | null;
}

export interface PollOption extends PollOptionDraft, SyncMeta {
  id: string;
  pollId: string;
}

export interface PollVote extends SyncMeta {
  pollId: string;
  optionId: string;
  memberId: string;
}

export interface PollDraft {
  tripId: string;
  question: string;
  closesAt: string | null;
  createdBy: string;
  options: PollOptionDraft[];
}

export interface Poll extends Omit<PollDraft, "options">, SyncMeta {
  id: string;
  options: PollOption[];
  votes: PollVote[];
}

export interface VoteDraft {
  pollId: string;
  optionId: string;
  memberId: string;
}

export interface SettlementDraft {
  tripId: string;
  fromMemberId: string;
  toMemberId: string;
  amountCents: number;
  settledAt: string;
}

export interface Settlement extends SettlementDraft, SyncMeta {
  id: string;
}

export interface Transfer {
  fromMemberId: string;
  toMemberId: string;
  amountCents: number;
}

export interface ExpenseCheck {
  amountCents: number;
  paidByMemberId: string;
  memberIds: string[];
  shares: ShareDraft[];
}

export interface VaultItem extends SyncMeta {
  id: string;
  tripId: string;
  label: string;
  bodyEncrypted: string;
  visibility: VaultVisibility;
}

export interface VaultDraft {
  tripId: string;
  label: string;
  /** Plain text until Phase 10. The column stays `body_encrypted` so the cipher can replace the value without a new table. */
  bodyEncrypted: string;
  visibility: VaultVisibility;
}

export type VaultPatch = Partial<Omit<VaultDraft, "tripId">>;

export interface ActivitySpan {
  id: string;
  day: string;
  startTime: string;
  endTime: string;
}

export interface Attendance {
  activityId: string;
  memberId: string;
}

export interface Conflict {
  activityId: string;
  otherActivityId: string;
  day: string;
  memberIds: string[];
  overlapMinutes: number;
}

export interface ActivityCheck {
  day: string;
  startTime: string;
  endTime: string;
  tripStart: string;
  tripEnd: string;
}
