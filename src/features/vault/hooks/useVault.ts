import { useCallback, useEffect, useState } from "react";
import { useReloadOnSync } from "../../sync/useReloadOnSync";
import type { ValidationIssue, VaultVisibility } from "../../../domain";
import { parseVaultForm } from "../schema";
import {
  createVaultItem,
  deleteVaultItem,
  loadVault,
  organizerVaultIssue,
  type VaultSnapshot,
} from "../../../services/vault";
import { isTauriRuntime } from "../../../services/runtime";

type Status = "loading" | "unavailable" | "missing" | "error" | "ready";

export function useVault(tripId: string) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<VaultSnapshot | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    if (!isTauriRuntime()) {
      setStatus("unavailable");
      return;
    }
    void loadVault(tripId).then((result) => {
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

  async function add(label: string, body: string, visibility: VaultVisibility): Promise<boolean> {
    if (!snapshot) return false;
    const parsed = parseVaultForm({ tripId, label, body, visibility });
    const roleIssue = organizerVaultIssue(visibility, snapshot.role);
    const next = parsed.ok ? [] : parsed.error;
    if (roleIssue) next.push({ field: "visibility", code: "organizer_only", message: roleIssue });
    setIssues(next);
    if (!parsed.ok || roleIssue) return false;
    setBusy(true);
    setActionError("");
    const saved = await createVaultItem({
      tripId,
      label: parsed.value.label,
      bodyEncrypted: parsed.value.body,
      visibility: parsed.value.visibility,
    });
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
    const saved = await deleteVaultItem(id);
    setBusy(false);
    if (!saved.ok) {
      setActionError(saved.error);
      return;
    }
    reload();
  }

  return { status, error, snapshot, issues, actionError, busy, resetMessages, add, remove };
}
