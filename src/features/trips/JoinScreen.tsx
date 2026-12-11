import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { ValidationIssue } from "../../domain";
import { offlineJoinService } from "../../services";
import { LabeledField, primaryButton, textLink } from "./LabeledField";
import { messageFor } from "./createTripIssues";
import { parseJoinForm } from "./schema";

export function JoinScreen() {
  const [inviteCode, setInviteCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [resultMessage, setResultMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = parseJoinForm({
      inviteCode: inviteCode.trim().toUpperCase(),
      displayName,
    });
    if (!parsed.ok) {
      setIssues(parsed.error);
      setResultMessage("");
      return;
    }
    setIssues([]);
    const joined = await offlineJoinService.join(parsed.value);
    setResultMessage(joined.ok ? "Joined." : joined.error);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Join a trip</h1>
      <p className="text-base">
        Needs internet to join. This phone can plan a trip by itself. Joining copies a trip from the
        organizer's phone, and that step waits until sync is available.
      </p>
      <form className="flex flex-col gap-2" onSubmit={(event) => void onSubmit(event)}>
        <LabeledField
          id="invite-code"
          label="Invite code"
          value={inviteCode}
          onChange={setInviteCode}
          autoCapitalize="characters"
          error={messageFor(issues, "inviteCode")}
        />
        <LabeledField
          id="join-name"
          label="Your name"
          value={displayName}
          onChange={setDisplayName}
          autoComplete="name"
          error={messageFor(issues, "displayName")}
        />
        <button type="submit" className={primaryButton}>
          Join trip
        </button>
        <p className="min-h-6 text-base" role="status" aria-live="polite">
          {resultMessage}
        </p>
      </form>
      <Link className={textLink} to="/">
        Back to trips
      </Link>
    </main>
  );
}
