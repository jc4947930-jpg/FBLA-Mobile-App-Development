import type { RecapStats } from "./recapModel";
import { countLabel } from "./recapModel";
import { RECAP_HEIGHT, RECAP_WIDTH } from "./recapPng";

const ink = "#0f172a";
const paper = "#f8fafc";

export function RecapCard({
  tripName,
  destination,
  dates,
  stats,
  cardRef,
}: {
  tripName: string;
  destination: string;
  dates: string;
  stats: RecapStats;
  cardRef?: (node: HTMLElement | null) => void;
}) {
  return (
    <article
      ref={cardRef}
      aria-label={`${tripName} recap card`}
      style={{
        width: RECAP_WIDTH,
        height: RECAP_HEIGHT,
        boxSizing: "border-box",
        background: paper,
        color: ink,
        padding: 72,
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <Motif />
      <p style={eyebrow}>Tagalong</p>
      <h1 style={title}>{tripName}</h1>
      <p style={body}>{destination}</p>
      <p style={body}>{dates}</p>
      <h2 style={heading}>The trip</h2>
      <p style={body}>{countLabel(stats.dayCount, "day", "days")}</p>
      <p style={body}>{countLabel(stats.activityCount, "activity", "activities")}</p>
      <p style={body}>{stats.totalSpentLabel}</p>
      <p style={body}>{stats.biggest ? `Biggest expense: ${stats.biggest.label}` : "No expenses"}</p>
      <p style={body}>{stats.checklistLabel}</p>
      <h2 style={heading}>Per person</h2>
      {stats.people.length === 0 ? <p style={body}>No travelers</p> : null}
      {stats.people.map((person) => (
        <p key={person.memberId} style={body}>
          {person.line}
        </p>
      ))}
    </article>
  );
}

function Motif() {
  return (
    <svg width="160" height="120" viewBox="0 0 64 48" aria-hidden="true">
      <path d="M8 40 L32 12 L56 40" fill="none" stroke={ink} strokeWidth="3" />
      <circle cx="8" cy="40" r="5" fill={ink} />
      <circle cx="32" cy="12" r="5" fill={ink} />
      <circle cx="56" cy="40" r="5" fill={ink} />
      <path d="M32 22c5 0 9 5 9 10a9 9 0 1 1-18 0c0-5 4-10 9-10z" fill={ink} />
      <circle cx="32" cy="32" r="3" fill={paper} />
    </svg>
  );
}

const eyebrow = { fontSize: 28, letterSpacing: 2, margin: "12px 0 0" };
const title = { fontSize: 64, lineHeight: 1.1, margin: "8px 0" };
const heading = { fontSize: 36, margin: "28px 0 8px" };
const body = { fontSize: 32, lineHeight: 1.3, margin: "4px 0" };
