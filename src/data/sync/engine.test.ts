import { describe, expect, it } from "vitest";
import type { SqlExecutor } from "../repositories/types";
import { runCycle } from "./engine";
import type { SyncRemote } from "./remote";

describe("runCycle", () => {
  it("stays offline when the server cannot be reached", async () => {
    const db: SqlExecutor = {
      select: async () => {
        throw new Error("unreachable");
      },
      execute: async () => {
        throw new Error("unreachable");
      },
      transact: async () => {
        throw new Error("unreachable");
      },
    };
    const remote: SyncRemote = {
      ensureUser: async () => {
        throw new Error("unreachable");
      },
      registerTrip: async () => {
        throw new Error("unreachable");
      },
      join: async () => {
        throw new Error("unreachable");
      },
      push: async () => {
        throw new Error("unreachable");
      },
      pullSince: async () => {
        throw new Error("unreachable");
      },
      pullTrip: async () => {
        throw new Error("unreachable");
      },
      subscribe: () => () => {},
    };
    await expect(runCycle(db, remote)).resolves.toEqual({
      phase: "offline",
      pending: 0,
      wrote: false,
    });
  });
});
