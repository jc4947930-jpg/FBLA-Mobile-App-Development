import type { Result } from "../../lib/result";
import type { SyncRecord } from "./merge";

/** The server calls the sync cycle is allowed to make. Tests pass a fake. */
export interface SyncRemote {
  ensureUser(): Promise<Result<string, string>>;
  registerTrip(tripId: string, inviteCode: string): Promise<Result<void, string>>;
  join(code: string, displayName: string): Promise<Result<string, string>>;
  push(records: SyncRecord[]): Promise<Result<void, string>>;
  pullSince(cursor: string): Promise<Result<SyncRecord[], string>>;
  pullTrip(tripId: string): Promise<Result<SyncRecord[], string>>;
  subscribe(onChange: () => void): () => void;
}
