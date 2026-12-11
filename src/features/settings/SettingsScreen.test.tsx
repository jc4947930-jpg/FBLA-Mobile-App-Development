import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { SettingsScreen } from "./SettingsScreen";

describe("SettingsScreen", () => {
  it("tells the browser build that the demo trip lives in the app", async () => {
    render(
      <MemoryRouter>
        <SettingsScreen />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Load demo trip" }));
    expect(
      await screen.findByText("Open Tagalong in the app to load the demo trip."),
    ).toBeInTheDocument();
  });
});
