import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { HomeScreen } from "./HomeScreen";

describe("HomeScreen", () => {
  it("shows the app name and a way into Settings", () => {
    render(
      <MemoryRouter>
        <HomeScreen />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Tagalong" })).toBeInTheDocument();
    expect(screen.getByText("Open Tagalong on the phone to load saved trips.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create a trip" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Join with a code" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Settings" })).toBeInTheDocument();
  });
});
