import { useCallback, useEffect, useState } from "react";
import { useReloadOnSync } from "../../sync/useReloadOnSync";
import type { Member, Trip } from "../../../domain";
import { isTauriRuntime, loadTrip } from "../../../services";

export type TripDetailState =
  | { status: "loading"; trip: Trip | null; members: Member[]; error: null }
  | { status: "unavailable"; trip: Trip | null; members: Member[]; error: null }
  | { status: "missing"; trip: Trip | null; members: Member[]; error: null }
  | { status: "ready"; trip: Trip; members: Member[]; error: null }
  | { status: "error"; trip: Trip | null; members: Member[]; error: string };

export function useTripDetail(tripId: string): TripDetailState & { reload: () => void } {
  const [state, setState] = useState<TripDetailState>({
    status: "loading",
    trip: null,
    members: [],
    error: null,
  });

  const reload = useCallback(() => {
    if (!isTauriRuntime()) {
      setState({ status: "unavailable", trip: null, members: [], error: null });
      return;
    }
    setState((current) => ({ ...current, status: "loading", error: null }));
    void loadTrip(tripId).then((result) => {
      if (!result.ok) {
        setState({ status: "error", trip: null, members: [], error: result.error });
        return;
      }
      if (!result.value) {
        setState({ status: "missing", trip: null, members: [], error: null });
        return;
      }
      setState({
        status: "ready",
        trip: result.value.trip,
        members: result.value.members,
        error: null,
      });
    });
  }, [tripId]);

  useEffect(() => {
    reload();
  }, [reload]);
  useReloadOnSync(reload);

  return { ...state, reload };
}
