import { useCallback, useEffect, useState } from "react";
import { useReloadOnSync } from "../../sync/useReloadOnSync";
import { isTauriRuntime } from "../../../services/runtime";
import { loadRecap } from "../../../services/recap";
import type { TripDump } from "../../../services/recap";
import { recapStats, type RecapStats } from "../recapModel";

type Status = "loading" | "unavailable" | "missing" | "error" | "ready";

export function useRecap(tripId: string) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<TripDump | null>(null);

  const reload = useCallback(() => {
    if (!isTauriRuntime()) {
      setStatus("unavailable");
      return;
    }
    setStatus("loading");
    setError("");
    void loadRecap(tripId).then((result) => {
      if (!result.ok) {
        setStatus("error");
        setError(result.error);
        return;
      }
      if (!result.value) {
        setStatus("missing");
        setSnapshot(null);
        return;
      }
      setSnapshot(result.value);
      setStatus("ready");
    });
  }, [tripId]);

  useEffect(() => {
    reload();
  }, [reload]);
  useReloadOnSync(reload);

  const stats: RecapStats | null = snapshot
    ? recapStats({
        trip: snapshot.trip,
        members: snapshot.members,
        activities: snapshot.activities,
        expenses: snapshot.expenses,
        checklist: snapshot.checklist,
      })
    : null;

  return { status, error, snapshot, stats };
}
