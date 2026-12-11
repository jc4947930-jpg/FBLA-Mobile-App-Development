import type { Activity, Expense, Poll } from "../../domain";
import { createId } from "../../lib/ids";
import { requireCents } from "../../lib/money";
import type { MemoryStore } from "./memoryStore";
import {
  alive,
  NotFoundError,
  onlyDefined,
  requireAlive,
  stampDelete,
  stampNew,
  touch,
  unique,
  writeBack,
  type Clock,
} from "./rows";
import type { ActivityRepository, ExpenseRepository, PollRepository } from "./types";

function attendeesFor(store: MemoryStore, activityId: string): string[] {
  return store.attendees
    .filter((row) => row.activityId === activityId && row.deletedAt === null)
    .map((row) => row.memberId);
}

function sharesFor(store: MemoryStore, expenseId: string) {
  return store.shares.filter((row) => row.expenseId === expenseId && row.deletedAt === null);
}

function withActivity(store: MemoryStore, row: Omit<Activity, "attendeeIds">): Activity {
  return { ...row, attendeeIds: attendeesFor(store, row.id) };
}

function withExpense(store: MemoryStore, row: Omit<Expense, "shares">): Expense {
  return { ...row, shares: sharesFor(store, row.id) };
}

function withPoll(store: MemoryStore, row: Omit<Poll, "options" | "votes">): Poll {
  return {
    ...row,
    options: alive(store.options).filter((option) => option.pollId === row.id),
    votes: alive(store.votes).filter((vote) => vote.pollId === row.id),
  };
}

function setAttendees(store: MemoryStore, activityId: string, memberIds: string[], now: string) {
  const wanted = new Set(unique(memberIds));
  for (const row of store.attendees) {
    if (row.activityId !== activityId) continue;
    if (wanted.has(row.memberId)) {
      if (row.deletedAt !== null) Object.assign(row, touch({ ...row, deletedAt: null }, now));
      wanted.delete(row.memberId);
    } else if (row.deletedAt === null) {
      Object.assign(row, stampDelete(row, now));
    }
  }
  for (const memberId of wanted) {
    store.attendees.push({ activityId, memberId, ...stampNew(now) });
  }
}

function setShares(
  store: MemoryStore,
  expenseId: string,
  shares: { memberId: string; shareCents: number }[],
  now: string,
) {
  const wanted = new Map<string, number>();
  for (const share of shares) {
    if (wanted.has(share.memberId)) throw new Error("duplicate share for member");
    wanted.set(share.memberId, requireCents(share.shareCents, "shareCents"));
  }
  for (const row of store.shares) {
    if (row.expenseId !== expenseId) continue;
    const cents = wanted.get(row.memberId);
    if (cents === undefined) {
      if (row.deletedAt === null) Object.assign(row, stampDelete(row, now));
      continue;
    }
    Object.assign(row, touch({ ...row, shareCents: cents, deletedAt: null }, now));
    wanted.delete(row.memberId);
  }
  for (const [memberId, shareCents] of wanted) {
    store.shares.push({ expenseId, memberId, shareCents, ...stampNew(now) });
  }
}

function centsOrNull(value: number | null): number | null {
  if (value === null) return null;
  const cents = requireCents(value, "estCostCents");
  if (cents < 0) throw new Error("estCostCents must be zero or more");
  return cents;
}

export function memoryActivities(store: MemoryStore, clock: Clock): ActivityRepository {
  return {
    async insert(draft) {
      const now = clock();
      const { attendeeIds, estCostCents, ...rest } = draft;
      const row = { id: createId(), ...rest, estCostCents: centsOrNull(estCostCents), ...stampNew(now) };
      store.activities.push(row);
      setAttendees(store, row.id, attendeeIds, now);
      return withActivity(store, row);
    },
    async listByTrip(tripId) {
      return alive(store.activities)
        .filter((row) => row.tripId === tripId)
        .sort((a, b) => a.day.localeCompare(b.day) || a.startTime.localeCompare(b.startTime))
        .map((row) => withActivity(store, row));
    },
    async update(id, patch) {
      const current = requireAlive(store.activities, id, "activity");
      const now = clock();
      const { attendeeIds, estCostCents, ...rest } = onlyDefined(patch);
      const next = touch(
        {
          ...current,
          ...rest,
          ...(estCostCents !== undefined ? { estCostCents: centsOrNull(estCostCents) } : {}),
        },
        now,
      );
      writeBack(store.activities, next);
      if (attendeeIds) setAttendees(store, id, attendeeIds, now);
      return withActivity(store, next);
    },
    async remove(id) {
      const current = requireAlive(store.activities, id, "activity");
      const now = clock();
      writeBack(store.activities, stampDelete(current, now));
      setAttendees(store, id, [], now);
    },
  };
}

export function memoryExpenses(store: MemoryStore, clock: Clock): ExpenseRepository {
  return {
    async insert(draft) {
      const now = clock();
      const amountCents = requireCents(draft.amountCents, "amountCents");
      if (amountCents <= 0) throw new Error("amountCents must be greater than zero");
      const { shares, ...rest } = draft;
      const row = { id: createId(), ...rest, amountCents, ...stampNew(now) };
      store.expenses.push(row);
      setShares(store, row.id, shares, now);
      return withExpense(store, row);
    },
    async listByTrip(tripId) {
      return alive(store.expenses)
        .filter((row) => row.tripId === tripId)
        .sort((a, b) => a.expenseDate.localeCompare(b.expenseDate) || a.createdAt.localeCompare(b.createdAt))
        .map((row) => withExpense(store, row));
    },
    async update(id, patch) {
      const current = requireAlive(store.expenses, id, "expense");
      const now = clock();
      const { shares, amountCents, ...rest } = onlyDefined(patch);
      const nextAmount = amountCents === undefined ? current.amountCents : requireCents(amountCents, "amountCents");
      if (nextAmount <= 0) throw new Error("amountCents must be greater than zero");
      const next = touch({ ...current, ...rest, amountCents: nextAmount }, now);
      writeBack(store.expenses, next);
      if (shares) setShares(store, id, shares, now);
      return withExpense(store, next);
    },
    async remove(id) {
      const current = requireAlive(store.expenses, id, "expense");
      const now = clock();
      writeBack(store.expenses, stampDelete(current, now));
      setShares(store, id, [], now);
    },
  };
}

export function memoryPolls(store: MemoryStore, clock: Clock): PollRepository {
  return {
    async insert(draft) {
      const now = clock();
      const { options, ...rest } = draft;
      const row = { id: createId(), ...rest, ...stampNew(now) };
      store.polls.push(row);
      for (const option of options) {
        store.options.push({ id: createId(), pollId: row.id, ...option, ...stampNew(now) });
      }
      return withPoll(store, row);
    },
    async listByTrip(tripId) {
      return alive(store.polls)
        .filter((row) => row.tripId === tripId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((row) => withPoll(store, row));
    },
    async vote(draft) {
      const poll = requireAlive(store.polls, draft.pollId, "poll");
      const option = alive(store.options).find(
        (row) => row.id === draft.optionId && row.pollId === poll.id,
      );
      if (!option) throw new NotFoundError("poll option", draft.optionId);
      const now = clock();
      const existing = store.votes.find(
        (row) => row.pollId === draft.pollId && row.memberId === draft.memberId,
      );
      if (existing) {
        Object.assign(existing, touch({ ...existing, optionId: draft.optionId, deletedAt: null }, now));
        return existing;
      }
      const vote = { ...draft, ...stampNew(now) };
      store.votes.push(vote);
      return vote;
    },
    async remove(id) {
      const current = requireAlive(store.polls, id, "poll");
      const now = clock();
      writeBack(store.polls, stampDelete(current, now));
      for (const option of store.options) {
        if (option.pollId === id && option.deletedAt === null) Object.assign(option, stampDelete(option, now));
      }
      for (const vote of store.votes) {
        if (vote.pollId === id && vote.deletedAt === null) Object.assign(vote, stampDelete(vote, now));
      }
    },
  };
}
