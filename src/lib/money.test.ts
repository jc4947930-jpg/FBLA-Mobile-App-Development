import { describe, expect, it } from "vitest";
import { addCents, formatCents, parseCents } from "./money";

describe("money", () => {
  it("parses decimal text into integer cents", () => {
    expect(parseCents("10")).toEqual({ ok: true, value: 1000 });
    expect(parseCents("10.5")).toEqual({ ok: true, value: 1050 });
    expect(parseCents("10.50")).toEqual({ ok: true, value: 1050 });
    expect(parseCents("0.50")).toEqual({ ok: true, value: 50 });
  });

  it("rejects floats and non-positive amounts", () => {
    expect(parseCents("10.555").ok).toBe(false);
    expect(parseCents("1e2").ok).toBe(false);
    expect(parseCents("0").ok).toBe(false);
    expect(parseCents("-1.00").ok).toBe(false);
  });

  it("formats cents without binary float math", () => {
    expect(formatCents(1050)).toEqual({ ok: true, value: "USD 10.50" });
    expect(formatCents(8640)).toEqual({ ok: true, value: "USD 86.40" });
    expect(formatCents(-50)).toEqual({ ok: true, value: "USD -0.50" });
  });

  it("adds only integers", () => {
    expect(addCents(1, 2)).toEqual({ ok: true, value: 3 });
    expect(addCents(1.5, 1).ok).toBe(false);
  });
});
