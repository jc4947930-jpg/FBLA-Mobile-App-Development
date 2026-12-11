import { describe, expect, it } from "vitest";
import { tabsFor } from "./sectionTabs";

describe("tabsFor", () => {
  it("hides Today and Recap while the trip is still being planned", () => {
    expect(tabsFor("planning").map((tab) => tab.label)).toEqual(["Plan", "Budget"]);
  });

  it("shows Today only while the trip is active", () => {
    expect(tabsFor("active").map((tab) => tab.label)).toEqual(["Plan", "Budget", "Today"]);
  });

  it("swaps Today for Recap after the trip is completed", () => {
    expect(tabsFor("completed").map((tab) => tab.label)).toEqual(["Plan", "Budget", "Recap"]);
  });
});
