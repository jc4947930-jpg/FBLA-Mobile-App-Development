import type { TripStatus } from "../../domain";

export interface TripTab {
  id: "plan" | "budget" | "today" | "recap";
  label: string;
  href: (tripId: string) => string;
}

/** Today exists only on an active trip. Recap replaces it once the trip is completed. */
export function tabsFor(status: TripStatus): TripTab[] {
  const tabs: TripTab[] = [
    { id: "plan", label: "Plan", href: (tripId) => `/trips/${tripId}/plan` },
    { id: "budget", label: "Budget", href: (tripId) => `/trips/${tripId}/budget` },
  ];
  if (status === "active") {
    tabs.push({ id: "today", label: "Today", href: (tripId) => `/trips/${tripId}/today` });
  }
  if (status === "completed") {
    tabs.push({ id: "recap", label: "Recap", href: (tripId) => `/trips/${tripId}/recap` });
  }
  return tabs;
}
