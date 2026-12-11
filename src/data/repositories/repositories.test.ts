import { describe, expect, it } from "vitest";
import type { Activity, TripDraft } from "../../domain";
import { createId } from "../../lib/ids";
import { seedDemoTrip } from "../seedDemoTrip";
import { createMemoryRepositories } from "./index";
import { NotFoundError, type Clock } from "./rows";

function manualClock(): Clock {
  let seconds = 0;
  return () => {
    seconds += 1;
    return new Date(Date.UTC(2027, 0, 1, 0, 0, seconds)).toISOString();
  };
}

function tripDraft(name = "Canyon Weekend"): TripDraft {
  return {
    name,
    destination: "Colorado Springs, CO",
    startDate: "2027-03-15",
    endDate: "2027-03-17",
    currency: "USD",
    status: "planning",
    inviteCode: "PEAK27",
    coverEmoji: "⛰️",
  };
}

function sharedOverlaps(activities: Activity[]): number {
  let count = 0;
  for (let leftIndex = 0; leftIndex < activities.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < activities.length; rightIndex += 1) {
      const left = activities[leftIndex];
      const right = activities[rightIndex];
      if (!left || !right || left.day !== right.day) continue;
      const overlaps = left.startTime < right.endTime && right.startTime < left.endTime;
      const shared = left.attendeeIds.some((id) => right.attendeeIds.includes(id));
      if (overlaps && shared) count += 1;
    }
  }
  return count;
}

describe("memory repositories", () => {
  it("stamps dirty and updated_at on every write and hides soft deletes", async () => {
    const repos = createMemoryRepositories(manualClock());
    const created = await repos.trips.insert(tripDraft());
    expect(created.dirty).toBe(true);
    expect(created.updatedAt).toBe(created.createdAt);

    const renamed = await repos.trips.update(created.id, { name: "Canyon Weekend Revised" });
    expect(renamed.dirty).toBe(true);
    expect(renamed.updatedAt > created.updatedAt).toBe(true);
    expect((await repos.trips.list()).map((trip) => trip.name)).toEqual(["Canyon Weekend Revised"]);

    await repos.trips.remove(created.id);
    expect(await repos.trips.get(created.id)).toBeNull();
    expect(await repos.trips.list()).toEqual([]);
    await expect(repos.trips.update(created.id, { name: "Nope" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("keeps members, expenses, checklist, and feed on the trip", async () => {
    const repos = createMemoryRepositories(manualClock());
    const trip = await repos.trips.insert(tripDraft());
    const alex = await repos.members.insert({
      tripId: trip.id,
      displayName: "Alex Rivera",
      role: "organizer",
      colorToken: "teal",
      isMe: true,
    });
    const sam = await repos.members.insert({
      tripId: trip.id,
      displayName: "Sam Patel",
      role: "traveler",
      colorToken: "amber",
      isMe: false,
    });
    const other = await repos.trips.insert(tripDraft("Other"));
    await repos.members.insert({
      tripId: other.id,
      displayName: "Riley Chen",
      role: "traveler",
      colorToken: "rose",
      isMe: false,
    });
    expect((await repos.members.listByTrip(trip.id)).map((member) => member.displayName)).toEqual([
      "Alex Rivera",
      "Sam Patel",
    ]);

    const expense = await repos.expenses.insert({
      tripId: trip.id,
      title: "Lunch",
      amountCents: 2000,
      currency: "USD",
      paidByMemberId: alex.id,
      expenseDate: "2027-03-15",
      category: "Food",
      splitMode: "equal",
      shares: [
        { memberId: alex.id, shareCents: 1000 },
        { memberId: sam.id, shareCents: 1000 },
      ],
    });
    const shares = expense.shares.reduce((sum, share) => sum + share.shareCents, 0);
    expect(shares).toBe(2000);
    expect(expense.shares.every((share) => share.dirty)).toBe(true);
    const edited = await repos.expenses.update(expense.id, { title: "Group lunch" });
    expect(edited.dirty).toBe(true);
    expect(edited.updatedAt > expense.updatedAt).toBe(true);

    const item = await repos.checklist.insert({
      tripId: trip.id,
      text: "Sunscreen",
      group: "packing",
      assigneeMemberId: alex.id,
      done: false,
    });
    const packed = await repos.checklist.update(item.id, { done: true });
    expect(packed.done).toBe(true);
    expect(packed.dirty).toBe(true);

    await repos.feed.insert({
      tripId: trip.id,
      authorMemberId: alex.id,
      kind: "announcement",
      body: "First",
    });
    await repos.feed.insert({
      tripId: trip.id,
      authorMemberId: sam.id,
      kind: "update",
      body: "Second",
    });
    expect((await repos.feed.listByTrip(trip.id)).map((post) => post.body)).toEqual([
      "Second",
      "First",
    ]);

    const saved = await repos.vault.insert({
      tripId: trip.id,
      label: "Hostel confirmation",
      bodyEncrypted: "PEAK-2048",
      visibility: "all",
    });
    expect(saved.dirty).toBe(true);
    const hidden = await repos.vault.update(saved.id, { visibility: "organizer" });
    expect(hidden.visibility).toBe("organizer");
    expect(hidden.dirty).toBe(true);
  });

  it("keeps one vote per member and marks the change dirty", async () => {
    const repos = createMemoryRepositories(manualClock());
    const trip = await repos.trips.insert(tripDraft());
    const member = await repos.members.insert({
      tripId: trip.id,
      displayName: "Alex Rivera",
      role: "organizer",
      colorToken: "teal",
      isMe: true,
    });
    const poll = await repos.polls.insert({
      tripId: trip.id,
      question: "Where should we eat Friday?",
      closesAt: null,
      createdBy: member.id,
      options: [
        { label: "Manitou", activityDraftJson: null },
        { label: "Downtown", activityDraftJson: null },
      ],
    });
    const [firstOption, secondOption] = poll.options;
    if (!firstOption || !secondOption) throw new Error("expected two options");
    await repos.polls.vote({ pollId: poll.id, optionId: firstOption.id, memberId: member.id });
    const changed = await repos.polls.vote({
      pollId: poll.id,
      optionId: secondOption.id,
      memberId: member.id,
    });
    expect(changed.optionId).toBe(secondOption.id);
    expect(changed.dirty).toBe(true);
    const [saved] = await repos.polls.listByTrip(trip.id);
    expect(saved?.votes).toHaveLength(1);
    expect(saved?.votes[0]?.optionId).toBe(secondOption.id);
  });

  it("loads the Colorado demo once, with one shared overlap", async () => {
    const repos = createMemoryRepositories(manualClock());
    const seeded = await seedDemoTrip(repos);
    expect(seeded.created).toBe(true);
    expect(seeded.trip.name).toBe("Colorado Spring Break");
    expect(seeded.trip.inviteCode).toBe("PEAK27");

    const members = await repos.members.listByTrip(seeded.trip.id);
    const activities = await repos.activities.listByTrip(seeded.trip.id);
    const expenses = await repos.expenses.listByTrip(seeded.trip.id);
    const checklist = await repos.checklist.listByTrip(seeded.trip.id);
    const posts = await repos.feed.listByTrip(seeded.trip.id);

    expect(members).toHaveLength(4);
    expect(members.filter((member) => member.isMe)).toHaveLength(1);
    expect(activities).toHaveLength(8);
    expect(sharedOverlaps(activities)).toBe(1);
    expect(expenses).toHaveLength(8);
    for (const expense of expenses) {
      const total = expense.shares.reduce((sum, share) => sum + share.shareCents, 0);
      expect(total).toBe(expense.amountCents);
    }
    expect(checklist).toHaveLength(6);
    expect(posts).toHaveLength(5);
    expect(await repos.vault.listByTrip(seeded.trip.id)).toHaveLength(2);
    expect(posts[0]?.body).toBe("Added sunscreen to the packing list.");

    const again = await seedDemoTrip(repos);
    expect(again.created).toBe(false);
    expect(again.trip.id).toBe(seeded.trip.id);
    expect(await repos.trips.list()).toHaveLength(1);
    expect(createId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});
