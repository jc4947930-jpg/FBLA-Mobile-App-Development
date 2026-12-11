import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { canChangeStatus, statusLabel } from "../../domain/lifecycle";
import {
  deleteTraveler,
  saveMemberName,
  saveTraveler,
  startOrCompleteTrip,
} from "../../services";
import { useTripDetail } from "./hooks/useTripDetail";
import { textLink } from "./LabeledField";
import { RosterEditor } from "./RosterEditor";
import { TripStatusActions } from "./TripStatusActions";
import { tabsFor } from "./sectionTabs";

export function TripScreen() {
  const { tripId } = useParams();
  if (!tripId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">Trip</h1>
        <p className="text-base">That trip link is missing an id.</p>
        <Link className={textLink} to="/">
          Back to trips
        </Link>
      </main>
    );
  }
  return <LoadedTrip tripId={tripId} />;
}

function LoadedTrip({ tripId }: { tripId: string }) {
  const detail = useTripDetail(tripId);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState("");

  async function advance(): Promise<void> {
    setPending(true);
    setActionError("");
    const result = await startOrCompleteTrip(tripId);
    setPending(false);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    detail.reload();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      {detail.status === "ready" ? null : <h1 className="text-2xl font-semibold">Trip</h1>}
      {detail.status === "loading" ? <p className="text-base">Loading trip…</p> : null}
      {detail.status === "unavailable" ? (
        <p className="text-base">Open Tagalong on the phone to open this trip.</p>
      ) : null}
      {detail.status === "missing" ? <p className="text-base">That trip is not on this phone.</p> : null}
      {detail.status === "error" ? (
        <p className="text-base" aria-live="polite">
          {detail.error}
        </p>
      ) : null}
      {detail.status === "ready" ? (
        <>
          <h1 className="text-2xl font-semibold">
            {detail.trip.coverEmoji} {detail.trip.name}
          </h1>
          <p className="text-base">
            {detail.trip.destination} · {detail.trip.startDate} to {detail.trip.endDate}
          </p>
          <Link className={textLink} to={`/trips/${detail.trip.id}/plan`}>
            Open the plan
          </Link>
          <Link className={textLink} to={`/trips/${detail.trip.id}/budget`}>
            Open the budget
          </Link>
          <Link className={textLink} to={`/trips/${detail.trip.id}/checklist`}>
            Open the checklist
          </Link>
          <Link className={textLink} to={`/trips/${detail.trip.id}/feed`}>
            Open the feed
          </Link>
          <Link className={textLink} to={`/trips/${detail.trip.id}/vault`}>
            Open the vault
          </Link>
          <Link className={textLink} to={`/trips/${detail.trip.id}/search`}>
            Search this trip
          </Link>
          {tabsFor(detail.trip.status)
            .filter((tab) => tab.id === "today" || tab.id === "recap")
            .map((tab) => (
              <Link key={tab.id} className={textLink} to={tab.href(detail.trip.id)}>
                {tab.label}
              </Link>
            ))}
          <p className="text-base">Status: {statusLabel(detail.trip.status)}</p>
          <p className="text-base font-medium">Invite code</p>
          <p className="text-2xl font-semibold tracking-widest">{detail.trip.inviteCode}</p>
          <p className="text-base">
            Read this code to a friend. They type it on the Join screen. Joining needs internet.
          </p>
          <TripStatusActions
            status={detail.trip.status}
            isOrganizer={canChangeStatus(detail.members.find((member) => member.isMe))}
            pending={pending}
            onAdvance={() => void advance()}
          />
          <p className="min-h-6 text-base" aria-live="polite">
            {actionError}
          </p>
          <RosterEditor
            members={detail.members}
            onAdd={async (name) => {
              const result = await saveTraveler(tripId, name);
              if (result.ok) detail.reload();
              return result;
            }}
            onRename={async (memberId, name) => {
              const result = await saveMemberName(tripId, memberId, name);
              if (result.ok) detail.reload();
              return result;
            }}
            onRemove={async (memberId) => {
              const result = await deleteTraveler(tripId, memberId);
              if (result.ok) detail.reload();
              return result;
            }}
          />
        </>
      ) : null}
      <Link className={textLink} to="/">
        Back to trips
      </Link>
    </main>
  );
}
