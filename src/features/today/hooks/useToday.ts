import { useCallback, useEffect, useState } from "react";
import { useReloadOnSync } from "../../sync/useReloadOnSync";
import { parseFeedForm } from "../../feed/schema";
import { createFeedPost } from "../../../services/feed";
import { openInMaps } from "../../../services/itinerary";
import { loadToday, type TodaySnapshot } from "../../../services/today";
import { scheduleReminder } from "../../../services/notify";
import { isTauriRuntime } from "../../../services/runtime";
import type { Activity } from "../../../domain";

type Status = "loading" | "unavailable" | "missing" | "error" | "ready";

export function useToday(tripId: string) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<TodaySnapshot | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [updateText, setUpdateText] = useState("");
  const [updateError, setUpdateError] = useState("");
  const [updateNote, setUpdateNote] = useState("");
  const [mapsError, setMapsError] = useState("");
  const [reminderNote, setReminderNote] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    if (!isTauriRuntime()) {
      setStatus("unavailable");
      return;
    }
    setStatus("loading");
    setError("");
    void loadToday(tripId).then((result) => {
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
      setNow(new Date());
      setSnapshot(result.value);
      setStatus("ready");
    });
  }, [tripId]);

  useEffect(() => {
    reload();
  }, [reload]);
  useReloadOnSync(reload);

  async function sendUpdate(): Promise<void> {
    const me = snapshot?.members.find((member) => member.isMe);
    if (!me) {
      setUpdateError("Add yourself to this trip before posting an update.");
      return;
    }
    const parsed = parseFeedForm({ tripId, authorMemberId: me.id, kind: "update", body: updateText });
    if (!parsed.ok) {
      setUpdateError(parsed.error.find((issue) => issue.field === "body")?.message ?? "Enter some text");
      return;
    }
    setBusy(true);
    setUpdateError("");
    const result = await createFeedPost({
      tripId,
      authorMemberId: me.id,
      kind: "update",
      body: parsed.value.body,
    });
    setBusy(false);
    if (!result.ok) {
      setUpdateError(result.error);
      return;
    }
    setUpdateText("");
    setUpdateNote("Update posted.");
  }

  async function remind(activity: Activity, when: Date): Promise<void> {
    setBusy(true);
    setReminderNote("");
    const place = activity.location.trim();
    const result = await scheduleReminder(
      when,
      activity.title,
      place ? `Starts in 30 minutes at ${place}.` : "Starts in 30 minutes.",
    );
    setBusy(false);
    setReminderNote(result.ok ? "Reminder set for 30 minutes before this activity." : result.error);
  }

  async function maps(location: string): Promise<void> {
    setMapsError("");
    const result = await openInMaps(location);
    if (!result.ok) setMapsError(result.error);
  }

  return {
    status,
    error,
    snapshot,
    now,
    updateText,
    setUpdateText,
    updateError,
    updateNote,
    mapsError,
    reminderNote,
    busy,
    sendUpdate,
    remind,
    maps,
  };
}
