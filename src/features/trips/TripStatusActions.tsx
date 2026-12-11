import type { TripStatus } from "../../domain";
import { advanceLabel } from "../../domain/lifecycle";
import { primaryButton } from "./LabeledField";

export function TripStatusActions({
  status,
  isOrganizer,
  pending,
  onAdvance,
}: {
  status: TripStatus;
  isOrganizer: boolean;
  pending: boolean;
  onAdvance: () => void;
}) {
  const label = advanceLabel(status);
  if (!label) {
    return <p className="text-base">This trip is completed.</p>;
  }
  if (!isOrganizer) {
    return <p className="text-base">Only the organizer can start or complete this trip.</p>;
  }
  return (
    <button type="button" className={primaryButton} disabled={pending} onClick={onAdvance}>
      {pending ? "Saving…" : label}
    </button>
  );
}
