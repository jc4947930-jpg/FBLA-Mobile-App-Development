import { useCallback, useEffect, useState } from "react";
import { useReloadOnSync } from "../../sync/useReloadOnSync";
import type { Activity, PollVote, ValidationIssue } from "../../../domain";
import { isTauriRuntime } from "../../../services/runtime";
import {
  castVote,
  createActivity,
  createPoll,
  deleteActivity,
  loadPlan,
  openInMaps,
  updateActivity,
  type PlanSnapshot,
} from "../../../services/itinerary";
import { activityIssues } from "../activityIssues";
import { parsePollForm } from "../schema";
import {
  centsToInput,
  emptyActivityForm,
  optionalCost,
  tripDays,
  type ActivityFormValue,
} from "../planModel";

type Status = "loading" | "unavailable" | "missing" | "error" | "ready";

export function useItinerary(tripId: string) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<PlanSnapshot | null>(null);
  const [selectedDay, setSelectedDay] = useState("");
  const [form, setForm] = useState<ActivityFormValue | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [formError, setFormError] = useState("");
  const [pollIssues, setPollIssues] = useState<ValidationIssue[]>([]);
  const [pollError, setPollError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    if (!isTauriRuntime()) {
      setStatus("unavailable");
      return;
    }
    void loadPlan(tripId).then((result) => {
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
      const plan = result.value;
      setSnapshot(plan);
      setSelectedDay((current) => {
        const days = tripDays(plan.trip.startDate, plan.trip.endDate);
        if (current && days.includes(current)) return current;
        return days[0] ?? "";
      });
      setStatus("ready");
    });
  }, [tripId]);

  useEffect(() => {
    reload();
  }, [reload]);
  useReloadOnSync(reload);

  const me = snapshot?.members.find((member) => member.isMe) ?? null;

  function openAdd(): void {
    if (!snapshot) return;
    setEditingId(null);
    setIssues([]);
    setFormError("");
    setForm(emptyActivityForm(selectedDay || snapshot.trip.startDate, me ? [me.id] : []));
  }

  function openEdit(activity: Activity): void {
    setEditingId(activity.id);
    setIssues([]);
    setFormError("");
    setForm({
      title: activity.title,
      day: activity.day,
      startTime: activity.startTime,
      endTime: activity.endTime,
      location: activity.location,
      notes: activity.notes,
      estCost: centsToInput(activity.estCostCents),
      attendeeIds: activity.attendeeIds,
    });
  }

  function useWinner(label: string): void {
    if (!snapshot) return;
    setEditingId(null);
    setIssues([]);
    setFormError("");
    setForm({
      ...emptyActivityForm(selectedDay || snapshot.trip.startDate, me ? [me.id] : []),
      title: label,
      location: label,
    });
  }

  async function submit(): Promise<void> {
    if (!snapshot || !form || !me) {
      setFormError(me ? "Could not save the activity." : "This phone has no traveler yet.");
      return;
    }
    const cost = optionalCost(form.estCost);
    const draft = {
      tripId: snapshot.trip.id,
      day: form.day,
      startTime: form.startTime,
      endTime: form.endTime,
      title: form.title,
      location: form.location,
      notes: form.notes,
      estCostCents: cost.ok ? cost.value : null,
      createdBy: me.id,
      attendeeIds: form.attendeeIds,
    };
    const found = await activityIssues(draft, snapshot.trip);
    const next = cost.ok
      ? found
      : [...found, { field: "estCostCents", code: "invalid_amount", message: cost.error }];
    setIssues(next);
    setFormError("");
    if (next.length > 0) return;
    setBusy(true);
    const saved = editingId ? await updateActivity(editingId, draft) : await createActivity(draft);
    setBusy(false);
    if (!saved.ok) {
      setFormError(saved.error);
      return;
    }
    setForm(null);
    setEditingId(null);
    reload();
  }

  async function remove(activityId: string): Promise<void> {
    if (pendingDelete !== activityId) {
      setPendingDelete(activityId);
      return;
    }
    setBusy(true);
    const removed = await deleteActivity(activityId);
    setBusy(false);
    setPendingDelete(null);
    if (!removed.ok) {
      setNotice(removed.error);
      return;
    }
    reload();
  }

  async function addPoll(question: string, labels: string[]): Promise<boolean> {
    if (!snapshot || !me) return false;
    const parsed = parsePollForm({
      tripId: snapshot.trip.id,
      question,
      closesAt: null,
      createdBy: me.id,
      options: labels.map((label) => ({ label, activityDraftJson: null })),
    });
    if (!parsed.ok) {
      setPollIssues(parsed.error);
      setPollError("");
      return false;
    }
    setBusy(true);
    const created = await createPoll(parsed.value);
    setBusy(false);
    if (!created.ok) {
      setPollError(created.error);
      return false;
    }
    setPollIssues([]);
    setPollError("");
    setSnapshot((current) => (current ? { ...current, polls: [...current.polls, created.value] } : current));
    return true;
  }

  function vote(pollId: string, optionId: string): void {
    if (!me) return;
    setBusy(true);
    void castVote({ pollId, optionId, memberId: me.id }).then((result) => {
      setBusy(false);
      if (!result.ok) {
        setPollError(result.error);
        return;
      }
      const saved: PollVote = result.value;
      setPollError("");
      setSnapshot((current) =>
        current
          ? {
              ...current,
              polls: current.polls.map((poll) =>
                poll.id === pollId
                  ? { ...poll, votes: [...poll.votes.filter((vote) => vote.memberId !== me.id), saved] }
                  : poll,
              ),
            }
          : current,
      );
    });
  }

  function maps(location: string): void {
    setNotice("");
    void openInMaps(location).then((result) => {
      if (!result.ok) setNotice(result.error);
    });
  }

  return {
    status,
    error,
    snapshot,
    selectedDay,
    setSelectedDay,
    form,
    setForm,
    editingId,
    issues,
    formError,
    pollIssues,
    pollError,
    pendingDelete,
    notice,
    busy,
    me,
    isOrganizer: me?.role === "organizer",
    openAdd,
    openEdit,
    useWinner,
    cancelForm: () => {
      setForm(null);
      setEditingId(null);
      setIssues([]);
      setFormError("");
    },
    submit: () => void submit(),
    remove: (activityId: string) => void remove(activityId),
    addPoll,
    vote,
    maps,
  };
}
