import { useCallback, useEffect, useState } from "react";
import { useReloadOnSync } from "../../sync/useReloadOnSync";
import type { Expense, Transfer, ValidationIssue } from "../../../domain";
import { parseCents } from "../../../lib/money";
import { isTauriRuntime } from "../../../services/runtime";
import {
  createExpense,
  deleteExpense,
  loadBudget,
  markPaid,
  saveBudgetTarget,
  sharesForSave,
  updateExpense,
  type BudgetSnapshot,
} from "../../../services/budget";
import {
  centsToInput,
  emptyExpenseForm,
  messageFor,
  planShares,
  type ExpenseFormValue,
} from "../budgetModel";
import { expenseIssues } from "../expenseIssues";

type Status = "loading" | "unavailable" | "missing" | "error" | "ready";

export function useBudget(tripId: string) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<BudgetSnapshot | null>(null);
  const [form, setForm] = useState<ExpenseFormValue | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [formError, setFormError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [targetText, setTargetText] = useState("");
  const [targetError, setTargetError] = useState("");

  const reload = useCallback(() => {
    if (!isTauriRuntime()) {
      setStatus("unavailable");
      return;
    }
    void loadBudget(tripId).then((result) => {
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
      setTargetText(
        result.value.trip.budgetTargetCents === null ? "" : centsToInput(result.value.trip.budgetTargetCents),
      );
      setStatus("ready");
    });
  }, [tripId]);

  useEffect(() => {
    reload();
  }, [reload]);
  useReloadOnSync(reload);

  function change(next: ExpenseFormValue): void {
    setForm(next);
    setIssues([]);
    setFormError("");
  }

  function openAdd(): void {
    if (!snapshot) return;
    const me = snapshot.members.find((member) => member.isMe);
    setEditingId(null);
    setIssues([]);
    setFormError("");
    setForm(emptyExpenseForm(me?.id ?? snapshot.members[0]?.id ?? "", snapshot.trip.startDate, snapshot.members.map((member) => member.id)));
  }

  function openEdit(expense: Expense): void {
    if (!snapshot) return;
    const custom: Record<string, string> = {};
    const percent: Record<string, string> = {};
    for (const member of snapshot.members) {
      const share = expense.shares.find((row) => row.memberId === member.id);
      custom[member.id] = share ? centsToInput(share.shareCents) : "";
      percent[member.id] =
        share && expense.amountCents > 0 ? String(Math.round((share.shareCents * 100) / expense.amountCents)) : "";
    }
    setEditingId(expense.id);
    setIssues([]);
    setFormError("");
    setForm({
      title: expense.title,
      amount: centsToInput(expense.amountCents),
      payerId: expense.paidByMemberId,
      expenseDate: expense.expenseDate,
      category: expense.category,
      splitMode: expense.splitMode,
      custom,
      percent,
    });
  }

  async function submit(): Promise<void> {
    if (!snapshot || !form) return;
    const memberIds = snapshot.members.map((member) => member.id);
    const plan = planShares(form, memberIds, snapshot.trip.currency);
    const found = await expenseIssues({
      title: form.title,
      amount: form.amount,
      currency: snapshot.trip.currency,
      expenseDate: form.expenseDate,
      category: form.category,
      splitMode: form.splitMode,
      amountCents: 0,
      paidByMemberId: form.payerId,
      memberIds,
      shares: plan.shares,
    });
    const hideShares = plan.issues.some((issue) => issue.field === "shares");
    const next = [...found.filter((issue) => !(hideShares && issue.field === "shares")), ...plan.issues];
    if (!form.payerId && !next.some((issue) => issue.field === "paidByMemberId")) {
      next.push({
        field: "paidByMemberId",
        code: "payer_not_member",
        message: "Choose a payer who is on this trip",
      });
    }
    setIssues(next);
    setFormError("");
    if (next.length > 0) return;
    const cents = parseCents(form.amount);
    if (!cents.ok) return;
    const weights =
      form.splitMode === "equal"
        ? memberIds.map(() => 1)
        : memberIds.map((id) => Number((form.percent[id] ?? "").trim() || "0"));
    setBusy(true);
    const split = await sharesForSave(
      form.splitMode,
      cents.value,
      memberIds,
      weights,
      form.payerId,
      plan.shares,
    );
    if (!split.ok) {
      setBusy(false);
      setFormError(split.error);
      return;
    }
    const assigned = split.value.reduce((sum, share) => sum + share.shareCents, 0);
    if (assigned !== cents.value) {
      setBusy(false);
      setFormError("Shares must add up to the amount exactly");
      return;
    }
    const draft = {
      tripId: snapshot.trip.id,
      title: form.title.trim(),
      amountCents: cents.value,
      currency: snapshot.trip.currency,
      paidByMemberId: form.payerId,
      expenseDate: form.expenseDate,
      category: form.category.trim(),
      splitMode: form.splitMode,
      shares: split.value,
    };
    const saved = editingId ? await updateExpense(editingId, draft) : await createExpense(draft);
    setBusy(false);
    if (!saved.ok) {
      setFormError(saved.error);
      return;
    }
    setForm(null);
    setEditingId(null);
    reload();
  }

  async function remove(expenseId: string): Promise<void> {
    if (pendingDelete !== expenseId) {
      setPendingDelete(expenseId);
      return;
    }
    setBusy(true);
    const removed = await deleteExpense(expenseId);
    setBusy(false);
    setPendingDelete(null);
    if (!removed.ok) {
      setError(removed.error);
      return;
    }
    reload();
  }

  async function pay(transfer: Transfer): Promise<void> {
    setBusy(true);
    const saved = await markPaid(tripId, transfer);
    setBusy(false);
    if (!saved.ok) {
      setError(saved.error);
      return;
    }
    reload();
  }

  async function saveTarget(): Promise<void> {
    const trimmed = targetText.trim();
    if (trimmed === "") {
      setTargetError("");
      const saved = await saveBudgetTarget(tripId, null);
      if (!saved.ok) setTargetError(saved.error);
      else reload();
      return;
    }
    const cents = parseCents(trimmed);
    if (!cents.ok) {
      setTargetError(cents.error);
      return;
    }
    setTargetError("");
    const saved = await saveBudgetTarget(tripId, cents.value);
    if (!saved.ok) setTargetError(saved.error);
    else reload();
  }

  return {
    status,
    error,
    snapshot,
    form,
    editingId,
    issues,
    formError,
    pendingDelete,
    busy,
    targetText,
    targetError,
    setTargetText,
    openAdd,
    openEdit,
    change,
    cancel: () => {
      setForm(null);
      setEditingId(null);
      setIssues([]);
      setFormError("");
    },
    submit: () => void submit(),
    remove: (id: string) => void remove(id),
    pay: (transfer: Transfer) => void pay(transfer),
    saveTarget: () => void saveTarget(),
    shareMessage: messageFor(issues, "shares"),
  };
}
