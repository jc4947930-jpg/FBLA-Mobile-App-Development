import { err, type Result } from "../lib/result";

export interface JoinRequest {
  inviteCode: string;
  displayName: string;
}

export interface JoinedTrip {
  tripId: string;
}

/** Phase 8 replaces this with the Supabase `join_trip` call. */
export interface JoinService {
  join(request: JoinRequest): Promise<Result<JoinedTrip, string>>;
}

export const offlineJoinService: JoinService = {
  async join() {
    return err("Needs internet to join.");
  },
};
