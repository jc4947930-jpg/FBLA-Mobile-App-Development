import {
  Importance,
  Schedule,
  Visibility,
  cancel,
  createChannel,
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { err, fromPromise, ok, type Result } from "../lib/result";
import { isTauriRuntime } from "./runtime";

const REMINDER_ID = 70330;
const CHANNEL_ID = "tagalong-reminders";

/**
 * One local reminder. `allowWhileIdle` is on so Android Doze does not hold it
 * until after the activity has started. Desktop Tauri ignores the schedule and
 * shows the notification immediately; the demo phone is Android.
 */
export async function scheduleReminder(when: Date, title: string, body: string): Promise<Result<void, string>> {
  if (!isTauriRuntime()) return err("Open Tagalong on the phone to set a reminder.");
  const allowed = await ensurePermission();
  if (!allowed.ok) return allowed;
  const channel = await fromPromise(
    createChannel({
      id: CHANNEL_ID,
      name: "Trip reminders",
      description: "A reminder 30 minutes before the next activity. It stays on this phone.",
      importance: Importance.High,
      visibility: Visibility.Public,
    }),
    "Could not set up reminders on this phone.",
  );
  if (!channel.ok) return channel;
  // A second tap replaces the one reminder. Canceling an id that is not pending is fine.
  await cancel([REMINDER_ID]).catch(() => undefined);
  return fromPromise(
    Promise.resolve().then(() => {
      sendNotification({
        id: REMINDER_ID,
        channelId: CHANNEL_ID,
        title,
        body,
        schedule: Schedule.at(when, false, true),
      });
    }),
    "Could not set the reminder.",
  );
}

async function ensurePermission(): Promise<Result<void, string>> {
  const allowed = await fromPromise(isPermissionGranted(), "Could not check notification permission.");
  if (!allowed.ok) return allowed;
  if (allowed.value) return ok(undefined);
  const asked = await fromPromise(requestPermission(), "Could not ask for notification permission.");
  if (!asked.ok) return asked;
  if (asked.value !== "granted") return err("Notifications stay off until you allow them for Tagalong.");
  return ok(undefined);
}
