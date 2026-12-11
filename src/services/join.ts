import { openDatabase } from "../data/db";
import { createSqliteRepositories } from "../data/repositories";
import { importTrip } from "../data/sync/engine";
import { createSupabaseRemote } from "../data/sync/supabaseRemote";
import { err, ok, type Result } from "../lib/result";
import { isTauriRuntime } from "./runtime";
import { requestSync } from "./sync";

export interface JoinRequest {
  inviteCode: string;
  displayName: string;
}

export interface JoinedTrip {
  tripId: string;
}

function joinMessage(raw: string): string {
  if (/not uploaded/i.test(raw)) return raw;
  if (/not on the server/i.test(raw)) {
    return "That code is not on the server yet. The organizer needs to open the app online once.";
  }
  if (/sign in/i.test(raw) || /anonymous/i.test(raw)) {
    return "Could not sign in. In the Supabase project, turn on anonymous sign-ins, then try again.";
  }
  if (/6 letters/i.test(raw)) return "Use 6 letters or digits";
  if (/enter a name/i.test(raw)) return "Enter a name";
  return "Could not reach the server. Your trips on this phone are unchanged.";
}

export async function joinTrip(request: JoinRequest): Promise<Result<JoinedTrip, string>> {
  try {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return err("Needs internet to join.");
    }
    if (!isTauriRuntime()) return err("Open Tagalong on the phone to join a trip.");
    const remote = createSupabaseRemote();
    if (!remote) return err("Sync is not set up on this phone yet.");
    const opened = await openDatabase();
    if (!opened.ok) return err(opened.error);
    const signed = await remote.ensureUser();
    if (!signed.ok) return err(joinMessage(signed.error));
    const joined = await remote.join(request.inviteCode, request.displayName);
    if (!joined.ok) return err(joinMessage(joined.error));
    const imported = await importTrip(opened.value, remote, joined.value);
    if (!imported.ok) return err(joinMessage(imported.error));
    const repos = createSqliteRepositories(opened.value);
    const members = await repos.members.listByTrip(joined.value);
    if (!members.some((member) => member.isMe)) {
      const taken = new Set(members.map((member) => member.colorToken));
      const colorToken = ["teal", "amber", "violet", "rose"].find((color) => !taken.has(color)) ?? "amber";
      await repos.members.insert({
        tripId: joined.value,
        displayName: request.displayName,
        role: "traveler",
        colorToken,
        isMe: true,
      });
    }
    requestSync();
    return ok({ tripId: joined.value });
  } catch {
    return err("Could not reach the server. Your trips on this phone are unchanged.");
  }
}
