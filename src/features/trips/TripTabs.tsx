import { Link } from "react-router-dom";
import type { TripStatus } from "../../domain";
import { textLink } from "./LabeledField";
import { tabsFor } from "./sectionTabs";

export function TripTabs({ tripId, status }: { tripId: string; status: TripStatus }) {
  return (
    <nav aria-label="Trip sections" className="flex flex-col">
      {tabsFor(status).map((tab) => (
        <Link key={tab.id} className={textLink} to={tab.href(tripId)}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
