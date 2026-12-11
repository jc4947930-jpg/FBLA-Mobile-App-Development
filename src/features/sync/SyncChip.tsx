import { syncStatusText, useSyncStatus } from "../../services/syncStatus";

export function SyncChip() {
  const phase = useSyncStatus((state) => state.phase);
  const pending = useSyncStatus((state) => state.pending);
  return (
    <p className="mx-auto w-full max-w-md px-6 pt-4 text-base" role="status" aria-live="polite">
      {syncStatusText(phase, pending)}
    </p>
  );
}
