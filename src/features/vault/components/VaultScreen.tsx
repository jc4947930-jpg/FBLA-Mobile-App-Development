import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { ValidationIssue, VaultVisibility } from "../../../domain";
import { visibilityLabel, visibleVault } from "../../../services/vault";
import { Field, primaryButton, secondaryButton, textLink } from "../../itinerary/components/Field";
import { useVault } from "../hooks/useVault";

export function VaultScreen() {
  const { tripId } = useParams();
  if (!tripId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">Vault</h1>
        <p className="text-base">That vault link is missing an id.</p>
        <Link className={textLink} to="/">
          Back to trips
        </Link>
      </main>
    );
  }
  return <LoadedVault tripId={tripId} />;
}

function LoadedVault({ tripId }: { tripId: string }) {
  const vault = useVault(tripId);
  const snapshot = vault.snapshot;
  const [label, setLabel] = useState("");
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState<VaultVisibility>("all");
  const items = snapshot ? visibleVault(snapshot.items, snapshot.role) : [];
  const organizer = snapshot?.role === "organizer";

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      {vault.status === "loading" ? <p className="text-base">Loading the vault…</p> : null}
      {vault.status === "unavailable" ? (
        <p className="text-base">Open Tagalong on the phone to open this vault.</p>
      ) : null}
      {vault.status === "missing" ? <p className="text-base">That trip is not on this phone.</p> : null}
      {vault.status === "error" ? (
        <p className="text-base" aria-live="polite">
          {vault.error}
        </p>
      ) : null}
      {vault.status === "ready" && snapshot ? (
        <>
          <h1 className="text-2xl font-semibold">{snapshot.trip.name} vault</h1>
          <p className="text-base">Confirmation numbers and addresses stay on this phone.</p>
          {items.length === 0 ? (
            <p className="text-base">Nothing saved yet. Add a confirmation number or an address below.</p>
          ) : null}
          <ul className="flex flex-col gap-4">
            {items.map((item) => (
              <li key={item.id} className="flex flex-col gap-1 border-b border-slate-300 pb-3">
                <p className="text-base font-medium">{item.label}</p>
                <p className="text-base">{item.bodyEncrypted}</p>
                <p className="text-base">{visibilityLabel(item.visibility)}</p>
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={vault.busy}
                  aria-label={`Delete ${item.label}`}
                  onClick={() => void vault.remove(item.id)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const nextVisibility = organizer ? visibility : "all";
              void vault.add(label, body, nextVisibility).then((saved) => {
                if (saved) {
                  setLabel("");
                  setBody("");
                  setVisibility("all");
                }
              });
            }}
          >
            <Field
              id="vault-label"
              label="Label"
              value={label}
              error={issue(vault.issues, "label")}
              onChange={(value) => {
                setLabel(value);
                vault.resetMessages();
              }}
            />
            <label htmlFor="vault-body" className="text-base font-medium">
              Text
            </label>
            <textarea
              id="vault-body"
              value={body}
              onChange={(event) => {
                setBody(event.target.value);
                vault.resetMessages();
              }}
              aria-invalid={issue(vault.issues, "body") ? true : undefined}
              aria-describedby="vault-body-error"
              className="min-h-24 rounded-md border border-slate-400 bg-white px-3 py-2 text-base"
            />
            <p id="vault-body-error" className="min-h-6 text-base" aria-live="polite">
              {issue(vault.issues, "body")}
            </p>
            {organizer ? (
              <>
                <label htmlFor="vault-visibility" className="text-base font-medium">
                  Who can see this
                </label>
                <select
                  id="vault-visibility"
                  className="min-h-12 rounded-md border border-slate-400 bg-white px-3 text-base"
                  value={visibility}
                  aria-describedby="vault-visibility-error"
                  onChange={(event) => setVisibility(event.target.value === "organizer" ? "organizer" : "all")}
                >
                  <option value="all">Everyone</option>
                  <option value="organizer">Organizers only</option>
                </select>
                <p id="vault-visibility-error" className="min-h-6 text-base" aria-live="polite">
                  {issue(vault.issues, "visibility")}
                </p>
              </>
            ) : null}
            <button type="submit" className={primaryButton} disabled={vault.busy}>
              Save
            </button>
          </form>
          <p className="min-h-6 text-base" aria-live="polite">
            {vault.actionError}
          </p>
        </>
      ) : null}
      <Link className={textLink} to={`/trips/${tripId}`}>
        Back to trip
      </Link>
    </main>
  );
}

function issue(issues: ValidationIssue[], field: string): string {
  return issues.find((item) => item.field === field)?.message ?? "";
}
