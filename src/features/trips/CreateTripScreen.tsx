import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ValidationIssue } from "../../domain";
import { isTauriRuntime, lookupOrganizerName, createTrip } from "../../services";
import { createTripIssues, messageFor } from "./createTripIssues";
import { LabeledField, primaryButton, textLink } from "./LabeledField";

const COVERS = [
  { emoji: "🏔️", label: "Mountains" },
  { emoji: "🏖️", label: "Beach" },
  { emoji: "🏙️", label: "City" },
  { emoji: "⛺", label: "Camp" },
  { emoji: "🚗", label: "Road" },
  { emoji: "🎡", label: "Park" },
] as const;

export function CreateTripScreen() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [coverEmoji, setCoverEmoji] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [knownName, setKnownName] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);

  useEffect(() => {
    if (!isTauriRuntime()) {
      setReady(true);
      return;
    }
    void lookupOrganizerName().then((result) => {
      if (result.ok) setKnownName(result.value);
      else setIssues([{ field: "form", code: "database", message: result.error }]);
      setReady(true);
    });
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const input = {
      name,
      destination,
      startDate,
      endDate,
      currency: currency.trim().toUpperCase(),
      coverEmoji,
      displayName: knownName ?? displayName,
    };
    const found = await createTripIssues(input);
    if (found.length > 0) {
      setIssues(found);
      return;
    }
    setPending(true);
    const saved = await createTrip(input);
    setPending(false);
    if (!saved.ok) {
      setIssues(saved.error);
      return;
    }
    navigate(`/trips/${saved.value.id}`);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Create a trip</h1>
      {ready ? null : <p className="text-base">Loading…</p>}
      <form className="flex flex-col gap-2" onSubmit={(event) => void onSubmit(event)}>
        <LabeledField id="trip-name" label="Trip name" value={name} onChange={setName} error={messageFor(issues, "name")} />
        <LabeledField
          id="destination"
          label="Destination"
          value={destination}
          onChange={setDestination}
          error={messageFor(issues, "destination")}
        />
        <LabeledField
          id="start-date"
          label="Start date"
          type="date"
          value={startDate}
          onChange={setStartDate}
          error={messageFor(issues, "startDate")}
        />
        <LabeledField
          id="end-date"
          label="End date"
          type="date"
          value={endDate}
          onChange={setEndDate}
          error={messageFor(issues, "endDate")}
        />
        <LabeledField
          id="currency"
          label="Currency"
          value={currency}
          onChange={setCurrency}
          autoCapitalize="characters"
          error={messageFor(issues, "currency")}
        />
        <div role="group" aria-labelledby="cover-label" aria-describedby="coverEmoji-error" className="flex flex-col gap-2">
          <p id="cover-label" className="text-base font-medium">
            Cover
          </p>
          <div className="flex flex-wrap gap-2">
            {COVERS.map((cover) => (
              <button
                key={cover.emoji}
                type="button"
                aria-pressed={coverEmoji === cover.emoji}
                className="inline-flex min-h-12 items-center justify-center rounded-md border border-slate-800 bg-white px-3 text-base"
                onClick={() => setCoverEmoji(cover.emoji)}
              >
                {`${cover.emoji} ${cover.label}`}
              </button>
            ))}
          </div>
          <p id="coverEmoji-error" className="min-h-6 text-base" aria-live="polite">
            {messageFor(issues, "coverEmoji") ?? ""}
          </p>
        </div>
        {knownName ? (
          <p className="text-base">{`You'll be the organizer, ${knownName}.`}</p>
        ) : (
          <LabeledField
            id="display-name"
            label="Your name"
            value={displayName}
            onChange={setDisplayName}
            autoComplete="name"
            error={messageFor(issues, "displayName")}
          />
        )}
        <button type="submit" className={primaryButton} disabled={pending || !ready}>
          {pending ? "Saving…" : "Create trip"}
        </button>
        <p className="min-h-6 text-base" aria-live="polite">
          {messageFor(issues, "form") ?? ""}
        </p>
      </form>
      <Link className={textLink} to="/">
        Back to trips
      </Link>
    </main>
  );
}
