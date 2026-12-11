import { useCallback, useEffect, useState } from "react";
import { useReloadOnSync } from "../../sync/useReloadOnSync";
import {
  emptySearch,
  loadSearch,
  searchTrip,
  type GroupedSearch,
  type SearchSnapshot,
} from "../../../services/search";
import { isTauriRuntime } from "../../../services/runtime";

type Status = "loading" | "unavailable" | "missing" | "error" | "ready";

export function useTripSearch(tripId: string) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<SearchSnapshot | null>(null);
  const [query, setQuery] = useState("");

  const reload = useCallback(() => {
    if (!isTauriRuntime()) {
      setStatus("unavailable");
      return;
    }
    void loadSearch(tripId).then((result) => {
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

  const groups: GroupedSearch = snapshot
    ? searchTrip(query, snapshot.role, snapshot.activities, snapshot.checklist, snapshot.posts, snapshot.vault)
    : emptySearch();

  return { status, error, query, setQuery, groups, tripName: snapshot?.trip.name ?? "" };
}
