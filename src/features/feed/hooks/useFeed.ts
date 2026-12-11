import { useCallback, useEffect, useState } from "react";
import { useReloadOnSync } from "../../sync/useReloadOnSync";
import type { FeedKind, ValidationIssue } from "../../../domain";
import { parseFeedForm } from "../schema";
import {
  announcementIssue,
  createFeedPost,
  deleteFeedPost,
  loadFeed,
  type FeedSnapshot,
} from "../../../services/feed";
import { isTauriRuntime } from "../../../services/runtime";

type Status = "loading" | "unavailable" | "missing" | "error" | "ready";

export function useFeed(tripId: string) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<FeedSnapshot | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    if (!isTauriRuntime()) {
      setStatus("unavailable");
      return;
    }
    void loadFeed(tripId).then((result) => {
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

  function resetMessages(): void {
    setIssues([]);
    setActionError("");
  }

  async function post(body: string, kind: FeedKind): Promise<boolean> {
    if (!snapshot) return false;
    const me = snapshot.members.find((member) => member.isMe);
    if (!me) {
      setActionError("This phone has no traveler on the trip.");
      return false;
    }
    const parsed = parseFeedForm({ tripId, authorMemberId: me.id, kind, body });
    const roleIssue = announcementIssue(kind, me.role);
    const next = parsed.ok ? [] : parsed.error;
    if (roleIssue) next.push({ field: "kind", code: "announcement_organizer_only", message: roleIssue });
    setIssues(next);
    if (!parsed.ok || roleIssue) return false;
    setBusy(true);
    setActionError("");
    const saved = await createFeedPost(parsed.value);
    setBusy(false);
    if (!saved.ok) {
      setActionError(saved.error);
      return false;
    }
    reload();
    return true;
  }

  async function remove(id: string): Promise<void> {
    setBusy(true);
    setActionError("");
    const saved = await deleteFeedPost(id);
    setBusy(false);
    if (!saved.ok) {
      setActionError(saved.error);
      return;
    }
    reload();
  }

  return { status, error, snapshot, issues, actionError, busy, resetMessages, post, remove };
}
