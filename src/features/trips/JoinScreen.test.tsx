import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { JoinScreen } from "./JoinScreen";

describe("JoinScreen", () => {
  it("explains that joining needs internet and rejects a short code", async () => {
    render(
      <MemoryRouter>
        <JoinScreen />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Needs internet to join/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Invite code"), { target: { value: "nope" } });
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Sam" } });
    fireEvent.click(screen.getByRole("button", { name: "Join trip" }));
    expect(await screen.findByText("Use 6 letters or digits")).toBeInTheDocument();
  });

  it("asks the stub join service after a valid code", async () => {
    render(
      <MemoryRouter>
        <JoinScreen />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Invite code"), { target: { value: "peak27" } });
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Sam" } });
    fireEvent.click(screen.getByRole("button", { name: "Join trip" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Needs internet to join.");
  });
});
