import type { MemberRole, TripStatus } from "./index";
import { err, ok, type Result } from "../lib/result";

const NEXT: Record<TripStatus, TripStatus | null> = {
  planning: "active",
  active: "completed",
  completed: null,
};

export function nextTripStatus(status: TripStatus): TripStatus | null {
  return NEXT[status];
}

/** One step forward only: planning → active → completed. */
export function transitionStatus(from: TripStatus, to: TripStatus): Result<TripStatus, string> {
  if (NEXT[from] !== to) {
    return err(`A trip can only move forward one step. ${from} cannot become ${to}.`);
  }
  return ok(to);
}

export function statusLabel(status: TripStatus): string {
  if (status === "planning") return "Planning";
  if (status === "active") return "Active";
  return "Completed";
}

export function advanceLabel(status: TripStatus): "Start trip" | "Complete trip" | null {
  if (status === "planning") return "Start trip";
  if (status === "active") return "Complete trip";
  return null;
}

/** The phone's own member must be the organizer. Travelers plan, they don't change status. */
export function canChangeStatus(member: { role: MemberRole; isMe: boolean } | undefined): boolean {
  return member?.isMe === true && member.role === "organizer";
}
