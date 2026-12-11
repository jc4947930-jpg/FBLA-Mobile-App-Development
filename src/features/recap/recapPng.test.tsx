import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RecapCard } from "./RecapCard";
import type { RecapStats } from "./recapModel";
import { RECAP_HEIGHT, RECAP_WIDTH, elementToPng, recapSvg } from "./recapPng";

const stats: RecapStats = {
  dayCount: 3,
  activityCount: 2,
  totalSpentCents: 1100,
  totalSpentLabel: "Total spent USD 11.00",
  people: [{ memberId: "a", paidCents: 100, owedCents: 534, line: "Alex paid USD 1.00, their share is USD 5.34." }],
  biggest: { title: "Museum", amountCents: 500, label: "Museum USD 5.00" },
  checklistDone: 2,
  checklistTotal: 3,
  checklistLabel: "2 of 3 checklist items done",
};

describe("recap card", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("is HTML laid out at 1080 by 1350", () => {
    render(<RecapCard tripName="Colorado Spring Break" destination="Colorado Springs" dates="2027-03-15 to 2027-03-17" stats={stats} />);
    const card = screen.getByRole("article", { name: "Colorado Spring Break recap card" });
    expect(card).toHaveStyle({ width: "1080px", height: "1350px" });
    const svg = recapSvg(card);
    expect(svg).toContain(`width="${RECAP_WIDTH}"`);
    expect(svg).toContain(`height="${RECAP_HEIGHT}"`);
    expect(svg).toContain("Colorado Spring Break");
    expect(svg).toContain("Total spent USD 11.00");
  });

  it("renders that HTML to a 1080 by 1350 PNG", async () => {
    render(<RecapCard tripName="Colorado Spring Break" destination="Colorado Springs" dates="2027-03-15 to 2027-03-17" stats={stats} />);
    const card = screen.getByRole("article", { name: "Colorado Spring Break recap card" });
    let size = { width: 0, height: 0 };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
      return {
        drawImage() {},
        getImageData: () => ({ data: [248, 250, 252, 255] }),
        fillRect() {},
        fillText() {},
        save() {},
        restore() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        stroke() {},
        arc() {},
        fill() {},
      } as unknown as CanvasRenderingContext2D;
    });
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, callback) {
      size = { width: this.width, height: this.height };
      callback(new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }));
    });
    class FakeImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        this.onload?.();
      }
    }
    vi.stubGlobal("Image", FakeImage);
    const png = await elementToPng(card);
    expect(png.ok).toBe(true);
    if (png.ok) expect(png.value.type).toBe("image/png");
    expect(size).toEqual({ width: 1080, height: 1350 });
  });
});
