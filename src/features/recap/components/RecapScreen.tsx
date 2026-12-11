import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { secondaryButton, textLink } from "../../itinerary/components/Field";
import { TripTabs } from "../../trips/TripTabs";
import { RecapCard } from "../RecapCard";
import { useRecap } from "../hooks/useRecap";
import { countLabel, exportFilename, itineraryText, tripJson } from "../recapModel";
import { RECAP_HEIGHT, downloadBlob, elementToPng } from "../recapPng";

const PREVIEW_SCALE = 0.3;

export function RecapScreen() {
  const { tripId } = useParams();
  if (!tripId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">Recap</h1>
        <p className="text-base">That recap link is missing an id.</p>
        <Link className={textLink} to="/">
          Back to trips
        </Link>
      </main>
    );
  }
  return <LoadedRecap tripId={tripId} />;
}

function LoadedRecap({ tripId }: { tripId: string }) {
  const recap = useRecap(tripId);
  const snapshot = recap.snapshot;
  const cardRef = useRef<HTMLElement | null>(null);
  const [exportMessage, setExportMessage] = useState("");
  const [itinerary, setItinerary] = useState("");

  async function saveCard(): Promise<void> {
    const node = cardRef.current;
    if (!node || !snapshot) return;
    setExportMessage("");
    const png = await elementToPng(node);
    if (!png.ok) {
      setExportMessage(png.error);
      return;
    }
    const filename = exportFilename(snapshot.trip.name, "png");
    downloadBlob(filename, png.value);
    setExportMessage(`Saved ${filename}.`);
  }

  function saveJson(): void {
    if (!snapshot) return;
    const filename = exportFilename(snapshot.trip.name, "json");
    const text = tripJson(snapshot);
    downloadBlob(filename, new Blob([text], { type: "application/json" }));
    setExportMessage(`Saved ${filename}.`);
  }

  function saveItinerary(): void {
    if (!snapshot) return;
    const text = itineraryText(snapshot.trip, snapshot.members, snapshot.activities);
    const filename = exportFilename(snapshot.trip.name, "txt");
    setItinerary(text);
    downloadBlob(filename, new Blob([text], { type: "text/plain" }));
    setExportMessage(`Saved ${filename}.`);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      {recap.status === "loading" ? <p className="text-base">Loading the recap…</p> : null}
      {recap.status === "unavailable" ? <p className="text-base">Open Tagalong on the phone to open the recap.</p> : null}
      {recap.status === "missing" ? <p className="text-base">That trip is not on this phone.</p> : null}
      {recap.status === "error" ? (
        <p className="text-base" aria-live="polite">
          {recap.error}
        </p>
      ) : null}
      {recap.status === "ready" && snapshot && recap.stats ? (
        <>
          <h1 className="text-2xl font-semibold">{snapshot.trip.name} recap</h1>
          <TripTabs tripId={snapshot.trip.id} status={snapshot.trip.status} />
          {snapshot.trip.status !== "completed" ? (
            <p className="text-base">Recap is available after this trip is completed.</p>
          ) : (
            <>
              <p className="text-base">{countLabel(recap.stats.dayCount, "day", "days")}</p>
              <p className="text-base">{countLabel(recap.stats.activityCount, "activity", "activities")}</p>
              <p className="text-base">{recap.stats.totalSpentLabel}</p>
              <p className="text-base">
                {recap.stats.biggest ? `Biggest expense: ${recap.stats.biggest.label}` : "No expenses"}
              </p>
              <p className="text-base">{recap.stats.checklistLabel}</p>
              <h2 className="text-lg font-semibold">Per person</h2>
              <ul className="flex flex-col gap-2">
                {recap.stats.people.map((person) => (
                  <li key={person.memberId} className="text-base">
                    {person.line}
                  </li>
                ))}
              </ul>
              <h2 className="text-lg font-semibold">Recap card</h2>
              <div className="relative w-full overflow-hidden" style={{ height: RECAP_HEIGHT * PREVIEW_SCALE }}>
                <div
                  className="absolute left-0 top-0"
                  style={{ transform: `scale(${PREVIEW_SCALE})`, transformOrigin: "top left" }}
                >
                  <RecapCard
                    tripName={snapshot.trip.name}
                    destination={snapshot.trip.destination}
                    dates={`${snapshot.trip.startDate} to ${snapshot.trip.endDate}`}
                    stats={recap.stats}
                    cardRef={(node) => {
                      cardRef.current = node;
                    }}
                  />
                </div>
              </div>
              <button type="button" className={secondaryButton} onClick={() => void saveCard()}>
                Save recap card
              </button>
              <button type="button" className={secondaryButton} onClick={saveJson}>
                Export JSON
              </button>
              <button type="button" className={secondaryButton} onClick={saveItinerary}>
                Export itinerary
              </button>
              <p className="min-h-6 text-base" aria-live="polite">
                {exportMessage}
              </p>
              {itinerary ? (
                <pre className="whitespace-pre-wrap text-base">{itinerary}</pre>
              ) : null}
            </>
          )}
          <Link className={textLink} to={`/trips/${snapshot.trip.id}`}>
            Back to the trip
          </Link>
        </>
      ) : null}
    </main>
  );
}
