import { describe, expect, it } from "vitest";
import { INVITE_ALPHABET, createInviteCode, unusedInviteCode } from "./inviteCode";

describe("invite codes", () => {
  it("uses 6 characters and skips look-alikes", () => {
    expect(INVITE_ALPHABET).toHaveLength(32);
    expect(INVITE_ALPHABET).not.toMatch(/[0O1I]/);
    const code = createInviteCode(() => 0);
    expect(code).toBe("AAAAAA");
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  });

  it("skips a code that is already on a trip", () => {
    let n = 0;
    const picks = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1];
    const code = unusedInviteCode(new Set(["AAAAAA"]), () => picks[n++] ?? 0);
    expect(code).toBe("BBBBBB");
  });
});
