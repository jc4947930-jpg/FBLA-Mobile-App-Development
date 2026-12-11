import { useCallback, useEffect, useState } from "react";
import { useReloadOnSync } from "../../sync/useReloadOnSync";
import type { Trip } from "../../../domain";
import { isTauriRuntime, listTrips } from "../../../services";

export type SavedTripsState =
  | { status: "loading"; trips: Trip[]; error: null }
  | { status: "unavailable"; trips: Trip[]; error: null }
  | { status: "ready"; trips: Trip[]; error: null }
  | { status: "error"; trips: Trip[]; error: string };

export function useSavedTrips(): SavedTripsState & { reload: () => void } {
  const [state, setState] = useState<SavedTripsState>({
    status: "loading",
    trips: [],
    error: null,
  });

  const reload = useCallback(() => {
    if (!isTauriRuntime()) {
      setState({ status: "unavailable", trips: [], error: null });
      return;
    }
    setState((current) => ({ ...current, status: "loading", error: null }));
    void listTrips().then((result) => {
      if (result.ok) {
        setState({ status: "ready", trips: result.value, error: null });
        return;
      }
      setState({ status: "error", trips: [], error: result.error });
    });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);
  useReloadOnSync(reload);

  return { ...state, reload };
}
