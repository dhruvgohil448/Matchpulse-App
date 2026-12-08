"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, statusClass, statusLabel } from "@/lib/share";

interface Summary {
  id: string;
  title: string;
  teamA: string;
  teamB: string;
  status: string;
  score: { runs: number; wickets: number; oversDisplay: string };
  result: { text: string } | null;
}

export function HomeScreen({ token }: { token: string }) {
  const [matches, setMatches] = useState<Summary[]>([]);
  const base = `/a/${token}`;

  useEffect(() => {
    void api<{ matches: Summary[] }>("/api/v1/matches", token)
      .then((data) => setMatches(data.matches))
      .catch(() => setMatches([]));
  }, [token]);

  const active = matches.filter((match) => ["LIVE", "PAUSED", "INNINGS_BREAK"].includes(match.status));
  const recent = matches.filter((match) => match.status === "COMPLETED" || match.status === "ABANDONED").slice(0, 4);

  return (
    <main className="page stack">
      <p className="tiny">MatchPulse</p>
      <h1>Score it. Share one link.</h1>
      <p className="muted">Works in the phone browser. Spectators never need this organizer link.</p>
      <Link className="btn primary wide" href={`${base}/match/new`}>Quick Match</Link>
      <Link className="btn wide" href={`${base}/tournament/new`}>Create tournament</Link>
      {active.length > 0 ? (
        <section className="stack">
          <h2>Resume</h2>
          {active.map((match) => (
            <Link key={match.id} href={`${base}/score/${match.id}`} className="list-btn">
              <span className="spread">
                <strong>{match.teamA} vs {match.teamB}</strong>
                <span className={`pill ${statusClass(match.status)}`}>{statusLabel(match.status)}</span>
              </span>
              <span className="muted">{match.score.runs}/{match.score.wickets} ({match.score.oversDisplay})</span>
            </Link>
          ))}
        </section>
      ) : null}
      {recent.length > 0 ? (
        <section className="stack">
          <h2>Recent results</h2>
          {recent.map((match) => (
            <Link key={match.id} href={`${base}/match/${match.id}`} className="list-btn">
              <strong>{match.title}</strong>
              <span className="muted">{match.result?.text ?? statusLabel(match.status)}</span>
            </Link>
          ))}
        </section>
      ) : (
        <section className="card">
          <p className="muted">No matches yet. A quick match only needs two team names and the overs.</p>
        </section>
      )}
    </main>
  );
}
