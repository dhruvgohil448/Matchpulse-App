"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, statusClass, statusLabel } from "@/lib/share";

interface Summary {
  id: string;
  title: string;
  status: string;
  visibility: string;
  score: { runs: number; wickets: number; oversDisplay: string };
  result: { text: string } | null;
}

const filters = ["All", "Live", "Upcoming", "Done"] as const;

export function MatchesScreen({ token }: { token: string }) {
  const [matches, setMatches] = useState<Summary[]>([]);
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [error, setError] = useState("");

  useEffect(() => {
    void api<{ matches: Summary[] }>("/api/v1/matches", token)
      .then((data) => setMatches(data.matches))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Could not load matches"));
  }, [token]);

  const shown = matches.filter((match) => {
    if (filter === "Live") return ["LIVE", "PAUSED", "INNINGS_BREAK"].includes(match.status);
    if (filter === "Upcoming") return match.status === "DRAFT" || match.status === "SCHEDULED";
    if (filter === "Done") return match.status === "COMPLETED" || match.status === "ABANDONED";
    return true;
  });

  return (
    <main className="page stack">
      <div className="spread">
        <h1>Matches</h1>
        <Link className="btn primary" href={`/a/${token}/match/new`}>New</Link>
      </div>
      <div className="row" style={{ overflowX: "auto" }}>
        {filters.map((item) => (
          <button key={item} className={`btn${filter === item ? " primary" : ""}`} onClick={() => setFilter(item)}>{item}</button>
        ))}
      </div>
      {error ? <p className="callout warn">{error}</p> : null}
      {shown.length === 0 ? <p className="muted">No matches in this list.</p> : null}
      {shown.map((match) => (
        <article key={match.id} className="card stack">
          <div className="spread">
            <strong>{match.title}</strong>
            <span className={`pill ${statusClass(match.status)}`}>{statusLabel(match.status)}</span>
          </div>
          <p className="muted">{match.result?.text ?? `${match.score.runs}/${match.score.wickets} (${match.score.oversDisplay})`}</p>
          <div className="grid-2">
            <Link className="btn primary" href={`/a/${token}/score/${match.id}`}>Score</Link>
            <Link className="btn" href={`/a/${token}/match/${match.id}`}>Admin</Link>
          </div>
        </article>
      ))}
    </main>
  );
}
