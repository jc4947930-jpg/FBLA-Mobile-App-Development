import { describe, expect, it } from "vitest";
import { createMemoryRepositories } from "../data/repositories/index";
import { INVITE_ALPHABET } from "../lib/inviteCode";
import {
  addTraveler,
  advanceTrip,
  findMyDisplayName,
  insertCreatedTrip,
  removeTraveler,
  renameMember,
  type NewTripInput,
} from "./tripWorkflow";

const INPUT: NewTripInput = {
  name: "Spring Break",
  destination: "Moab",
  startDate: "2027-03-20",
  endDate: "2027-03-22",
  currency: "USD",
  coverEmoji: "🏔️",
  displayName: "Alex Rivera",
};

describe("trip workflow", () => {
  it("saves a planning trip with the organizer and a readable invite code", async () => {
    const repos = createMemoryRepositories();
    const saved = await insertCreatedTrip(repos, INPUT);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.value.status).toBe("planning");
    expect(saved.value.inviteCode).toHaveLength(6);
    for (const char of saved.value.inviteCode) {
      expect(INVITE_ALPHABET.includes(char)).toBe(true);
    }
    const members = await repos.members.listByTrip(saved.value.id);
    expect(members).toHaveLength(1);
    expect(members[0]).toMatchObject({
      displayName: "Alex Rivera",
      role: "organizer",
      isMe: true,
    });
    expect(await findMyDisplayName(repos)).toBe("Alex Rivera");
  });

  it("returns the end-date error and does not save", async () => {
    const repos = createMemoryRepositories();
    const saved = await insertCreatedTrip(repos, { ...INPUT, endDate: "2027-03-01" });
    expect(saved.ok).toBe(false);
    if (saved.ok) return;
    expect(saved.error).toEqual([
      expect.objectContaining({
        field: "endDate",
        message: "End date must be on or after the start date",
      }),
    ]);
    expect(await repos.trips.list()).toHaveLength(0);
  });

  it("adds, renames, and removes travelers but keeps the organizer", async () => {
    const repos = createMemoryRepositories();
    const saved = await insertCreatedTrip(repos, INPUT);
    if (!saved.ok) throw new Error("setup");
    const added = await addTraveler(repos, saved.value.id, "Sam Patel");
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const renamed = await renameMember(repos, saved.value.id, added.value.id, "Sam P.");
    expect(renamed.ok).toBe(true);
    if (!renamed.ok) return;
    expect(renamed.value.displayName).toBe("Sam P.");
    const blank = await addTraveler(repos, saved.value.id, "  ");
    expect(blank.ok).toBe(false);
    const organizer = (await repos.members.listByTrip(saved.value.id)).find((member) => member.isMe);
    if (!organizer) throw new Error("missing organizer");
    const kept = await removeTraveler(repos, saved.value.id, organizer.id);
    expect(kept).toEqual({ ok: false, error: "The organizer stays on the trip." });
    const removed = await removeTraveler(repos, saved.value.id, added.value.id);
    expect(removed.ok).toBe(true);
    expect(await repos.members.listByTrip(saved.value.id)).toHaveLength(1);
  });

  it("moves planning to active to completed and stops", async () => {
    const repos = createMemoryRepositories();
    const saved = await insertCreatedTrip(repos, INPUT);
    if (!saved.ok) throw new Error("setup");
    const active = await advanceTrip(repos, saved.value.id);
    expect(active.ok && active.value.status).toBe("active");
    const completed = await advanceTrip(repos, saved.value.id);
    expect(completed.ok && completed.value.status).toBe("completed");
    const stuck = await advanceTrip(repos, saved.value.id);
    expect(stuck.ok).toBe(false);
    expect((await repos.trips.get(saved.value.id))?.status).toBe("completed");
  });

  it("refuses the status change when this phone is not the organizer", async () => {
    const repos = createMemoryRepositories();
    const saved = await insertCreatedTrip(repos, INPUT);
    if (!saved.ok) throw new Error("setup");
    const me = (await repos.members.listByTrip(saved.value.id))[0];
    if (!me) throw new Error("missing organizer");
    await repos.members.update(me.id, { role: "traveler" });
    const refused = await advanceTrip(repos, saved.value.id);
    expect(refused).toEqual({
      ok: false,
      error: "Only the organizer can start or complete the trip.",
    });
    expect((await repos.trips.get(saved.value.id))?.status).toBe("planning");
  });
});
