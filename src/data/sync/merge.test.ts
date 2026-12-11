import { describe, expect, it } from "vitest";
import { mergeRecords, type SyncRecord } from "./merge";

const T1 = "2026-12-10T00:00:01.000Z";
const T2 = "2026-12-10T00:00:02.000Z";
const T3 = "2026-12-10T00:00:03.000Z";

function record(updatedAt: string, deleted: boolean, title: string): SyncRecord {
  return {
    id: "row-1",
    tripId: "trip-1",
    kind: "expense",
    updatedAt,
    deleted,
    data: { title },
  };
}

describe("mergeRecords", () => {
  it("keeps the newer of two concurrent edits", () => {
    const mine = record(T2, false, "mine");
    const theirs = record(T1, false, "theirs");
    const remoteWins = mergeRecords(record(T1, false, "mine"), record(T2, false, "theirs"));
    const localWins = mergeRecords(mine, theirs);
    expect(remoteWins.writeLocal).toBe(true);
    expect(remoteWins.dirty).toBe(false);
    expect(remoteWins.winner.data.title).toBe("theirs");
    expect(localWins.writeLocal).toBe(false);
    expect(localWins.dirty).toBe(true);
    expect(localWins.winner.data.title).toBe("mine");
  });

  it("lets a newer delete beat an edit, and a newer edit beat a delete", () => {
    const editWins = mergeRecords(record(T2, false, "edited"), record(T1, true, "gone"));
    const deleteWins = mergeRecords(record(T1, false, "edited"), record(T2, true, "gone"));
    const localDeleteWins = mergeRecords(record(T2, true, "gone"), record(T1, false, "edited"));
    expect(editWins.writeLocal).toBe(false);
    expect(editWins.winner.deleted).toBe(false);
    expect(editWins.dirty).toBe(true);
    expect(deleteWins.writeLocal).toBe(true);
    expect(deleteWins.winner.deleted).toBe(true);
    expect(deleteWins.dirty).toBe(false);
    expect(localDeleteWins.writeLocal).toBe(false);
    expect(localDeleteWins.winner.deleted).toBe(true);
    expect(localDeleteWins.dirty).toBe(true);
  });

  it("ignores an older record that arrives after a newer one", () => {
    const first = mergeRecords(null, record(T3, false, "newer"));
    const second = mergeRecords(first.winner, record(T1, false, "older"));
    expect(second.writeLocal).toBe(false);
    expect(second.winner.data.title).toBe("newer");
    expect(second.dirty).toBe(true);
  });

  it("does nothing when the same row is pulled again", () => {
    const remote = record(T1, false, "same");
    const applied = mergeRecords(null, remote);
    const again = mergeRecords(applied.winner, remote);
    const offset = mergeRecords(applied.winner, {
      ...remote,
      updatedAt: "2026-12-10T00:00:01.000+00:00",
    });
    expect(again).toEqual({ winner: applied.winner, writeLocal: false, dirty: false });
    expect(offset.writeLocal).toBe(false);
    expect(offset.dirty).toBe(false);
  });
});
