import { useEffect, useRef } from "react";
import { useSyncStatus } from "../../services/syncStatus";

/** Reload a screen after a pull writes rows. The first value is the load the screen already does. */
export function useReloadOnSync(reload: () => void): void {
  const revision = useSyncStatus((state) => state.revision);
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (seen.current === null || seen.current === revision) {
      seen.current = revision;
      return;
    }
    seen.current = revision;
    reload();
  }, [revision, reload]);
}
