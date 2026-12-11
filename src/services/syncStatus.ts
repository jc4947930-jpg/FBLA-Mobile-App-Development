import { create } from "zustand";

export type SyncPhase = "synced" | "syncing" | "offline";

interface SyncSnapshot {
  phase: SyncPhase;
  pending: number;
  revision: number;
}

export const useSyncStatus = create<SyncSnapshot>(() => ({
  phase: "offline",
  pending: 0,
  revision: 0,
}));

export function setSyncPhase(phase: SyncPhase, pending: number, wrote: boolean): void {
  const current = useSyncStatus.getState();
  useSyncStatus.setState({
    phase,
    pending,
    revision: wrote ? current.revision + 1 : current.revision,
  });
}

export function syncStatusText(phase: SyncPhase, pending: number): string {
  if (phase === "syncing") return "Syncing";
  if (phase === "offline" && pending > 0) {
    const noun = pending === 1 ? "change" : "changes";
    return `Offline — ${pending} ${noun} saved on this phone`;
  }
  if (phase === "offline") return "Offline";
  return "Synced";
}
