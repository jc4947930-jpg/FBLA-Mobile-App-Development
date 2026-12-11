import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Member } from "../../domain";
import { ok, type Result } from "../../lib/result";
import { RosterEditor } from "./RosterEditor";

function member(overrides: Partial<Member>): Member {
  return {
    id: "m1",
    tripId: "t1",
    displayName: "Alex",
    role: "organizer",
    colorToken: "teal",
    isMe: true,
    createdAt: "2026-12-10T00:00:00.000Z",
    updatedAt: "2026-12-10T00:00:00.000Z",
    deletedAt: null,
    dirty: false,
    ...overrides,
  };
}

describe("RosterEditor", () => {
  it("asks for a name and does not offer to remove the organizer", async () => {
    const onAdd = (): Promise<Result<Member, string>> => Promise.resolve(ok(member({})));
    render(
      <RosterEditor
        members={[
          member({ id: "org", displayName: "Alex" }),
          member({ id: "sam", displayName: "Sam", role: "traveler", isMe: false }),
        ]}
        onAdd={onAdd}
        onRename={() => Promise.resolve(ok(member({})))}
        onRemove={() => Promise.resolve(ok(undefined))}
      />,
    );
    expect(screen.queryByRole("button", { name: "Remove Alex" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Sam" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add traveler" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
  });
});
