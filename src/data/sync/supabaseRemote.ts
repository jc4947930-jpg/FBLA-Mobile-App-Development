import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { err, ok, type Result } from "../../lib/result";
import type { SyncRecord } from "./merge";
import type { SyncRemote } from "./remote";

function envValue(key: "VITE_SUPABASE_URL" | "VITE_SUPABASE_ANON_KEY"): string {
  const value = import.meta.env[key];
  return typeof value === "string" ? value.trim() : "";
}

interface RemoteRow {
  id: string;
  trip_id: string;
  kind: string;
  data: unknown;
  updated_at: string;
  deleted: boolean;
}

function fromRow(row: RemoteRow): SyncRecord | null {
  if (!row.data || typeof row.data !== "object" || Array.isArray(row.data)) return null;
  return {
    id: row.id,
    tripId: row.trip_id,
    kind: row.kind,
    updatedAt: row.updated_at,
    deleted: row.deleted === true,
    data: row.data as Record<string, unknown>,
  };
}

function isRemoteRow(value: unknown): value is RemoteRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.trip_id === "string" &&
    typeof row.kind === "string" &&
    typeof row.updated_at === "string" &&
    typeof row.deleted === "boolean"
  );
}

function message(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Could not reach the server";
}

export function createSupabaseRemote(): SyncRemote | null {
  const url = envValue("VITE_SUPABASE_URL");
  const anonKey = envValue("VITE_SUPABASE_ANON_KEY");
  if (!url || !anonKey) return null;
  // The anonymous user id has to survive a restart or this phone loses membership.
  // Trip rows stay in SQLite. This is the auth session, not trip data.
  const client = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return remoteFrom(client);
}

function remoteFrom(client: SupabaseClient): SyncRemote {
  return {
    async ensureUser() {
      try {
        const existing = await client.auth.getSession();
        const current = existing.data.session?.user.id;
        if (current) return ok(current);
        const signed = await client.auth.signInAnonymously();
        const id = signed.data.user?.id;
        if (signed.error || !id) return err(signed.error?.message ?? "Could not sign in");
        return ok(id);
      } catch (error) {
        return err(message(error));
      }
    },
    async registerTrip(tripId, inviteCode) {
      try {
        const { error } = await client.rpc("create_trip", { trip_id: tripId, invite_code: inviteCode });
        return error ? err(error.message) : ok(undefined);
      } catch (error) {
        return err(message(error));
      }
    },
    async join(code, displayName) {
      try {
        const { data, error } = await client.rpc("join_trip", { code, display_name: displayName });
        if (error) return err(error.message);
        return typeof data === "string" && data.length > 0 ? ok(data) : err("Could not join that trip.");
      } catch (error) {
        return err(message(error));
      }
    },
    async push(records) {
      try {
        const { error } = await client.from("sync_records").upsert(
          records.map((record) => ({
            id: record.id,
            trip_id: record.tripId,
            kind: record.kind,
            data: record.data,
            updated_at: new Date(record.updatedAt).toISOString(),
            deleted: record.deleted,
          })),
          { onConflict: "id" },
        );
        return error ? err(error.message) : ok(undefined);
      } catch (error) {
        return err(message(error));
      }
    },
    async pullSince(cursor) {
      try {
        const { data, error } = await client
          .from("sync_records")
          .select("id, trip_id, kind, data, updated_at, deleted")
          .gte("updated_at", cursor)
          // shortcut: one page of 1000 rows; pull again by cursor if a trip grows past that.
          .limit(1000);
        return rowsFrom(data, error);
      } catch (error) {
        return err(message(error));
      }
    },
    async pullTrip(tripId) {
      try {
        const { data, error } = await client
          .from("sync_records")
          .select("id, trip_id, kind, data, updated_at, deleted")
          .eq("trip_id", tripId)
          .limit(1000);
        return rowsFrom(data, error);
      } catch (error) {
        return err(message(error));
      }
    },
    subscribe(onChange) {
      try {
        const channel = client
          .channel("tagalong-sync")
          .on("postgres_changes", { event: "*", schema: "public", table: "sync_records" }, () => {
            onChange();
          })
          .subscribe();
        return () => {
          void client.removeChannel(channel);
        };
      } catch {
        return () => {};
      }
    },
  };
}

function rowsFrom(data: unknown, error: { message: string } | null): Result<SyncRecord[], string> {
  if (error) return err(error.message);
  if (!Array.isArray(data)) return ok([]);
  const records: SyncRecord[] = [];
  for (const row of data) {
    if (!isRemoteRow(row)) continue;
    const mapped = fromRow(row);
    if (mapped) records.push(mapped);
  }
  return ok(records);
}
