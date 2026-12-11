import { useCallback, useEffect, useState } from "react";
import { useReloadOnSync } from "../../sync/useReloadOnSync";
import type { ChecklistGroup, ChecklistItem, ValidationIssue } from "../../../domain";
import {
  assigneeIssue,
  createChecklistItem,
  deleteChecklistItem,
  loadChecklist,
  updateChecklistItem,
  type ChecklistSnapshot,
} from "../../../services/checklist";
import { isTauriRuntime } from "../../../services/runtime";
import { parseChecklistForm } from "../schema";

type Status = "loading" | "unavailable" | "missing" | "error" | "ready";

export function useChecklist(tripId: string) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<ChecklistSnapshot | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    if (!isTauriRuntime()) {
      setStatus("unavailable");
      return;
    }
    void loadChecklist(tripId).then((result) => {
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

  async function add(input: {
    text: string;
    group: ChecklistGroup;
    assigneeMemberId: string | null;
  }): Promise<boolean> {
    if (!snapshot) return false;
    const parsed = parseChecklistForm({ tripId, done: false, ...input });
    const memberIds = snapshot.members.map((member) => member.id);
    const assignee = assigneeIssue(input.assigneeMemberId, memberIds);
    const next = parsed.ok ? [] : parsed.error;
    if (assignee) next.push({ field: "assigneeMemberId", code: "assignee", message: assignee });
    setIssues(next);
    if (!parsed.ok || assignee) return false;
    setBusy(true);
    setActionError("");
    const saved = await createChecklistItem(parsed.value);
    setBusy(false);
    if (!saved.ok) {
      setActionError(saved.error);
      return false;
    }
    reload();
    return true;
  }

  async function change(item: ChecklistItem, patch: { done?: boolean; assigneeMemberId?: string | null }): Promise<void> {
    setBusy(true);
    setActionError("");
    const saved = await updateChecklistItem(item.id, tripId, patch);
    setBusy(false);
    if (!saved.ok) {
      setActionError(saved.error);
      return;
    }
    reload();
  }

  async function remove(id: string): Promise<void> {
    setBusy(true);
    setActionError("");
    const saved = await deleteChecklistItem(id);
    setBusy(false);
    if (!saved.ok) {
      setActionError(saved.error);
      return;
    }
    reload();
  }

  return { status, error, snapshot, issues, actionError, busy, resetMessages, add, change, remove };
}
