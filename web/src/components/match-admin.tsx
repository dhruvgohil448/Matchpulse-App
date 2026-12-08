"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { replay } from "@/lib/domain/engine";
import type { MatchRecord } from "@/lib/domain/types";
import { api, shareOrCopy, statusClass, statusLabel } from "@/lib/share";

export function MatchAdmin({ token, matchId }: { token: string; matchId: string }) {
  const [match, setMatch] = useState<MatchRecord | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reason, setReason] = useState("");
  const [runs, setRuns] = useState("0");
  const [teamA, setTeamA] = useState("");
  const [teamB, setTeamB] = useState("");
  const [venue, setVenue] = useState("");
  const [origin, setOrigin] = useState("");

  async function load() {
    const data = await api<{ match: MatchRecord }>(`/api/v1/matches/${matchId}`, token);
    setMatch(data.match);
    setTeamA(data.match.teamA);
    setTeamB(data.match.teamB);
    setVenue(data.match.venue);
    setOrigin(window.location.origin);
  }

  useEffect(() => {
    void load().catch((caught) => setError(caught instanceof Error ? caught.message : "Could not open admin"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  async function act(path: string, body?: unknown) {
    setError("");
    try {
      const data = await api<{ match?: MatchRecord; path?: string }>(path, token, {
        method: "POST",
        body: JSON.stringify(body ?? {}),
      });
      if (data.match) setMatch(data.match);
      if (data.path) {
        const url = `${window.location.origin}${data.path}`;
        setNotice(url);
        await navigator.clipboard.writeText(url).catch(() => undefined);
      }
      if (!data.match) await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Action failed");
    }
  }

  async function command(commandBody: unknown) {
    await act(`/api/v1/matches/${matchId}/commands`, {
      clientEventId: crypto.randomUUID(),
      expectedVersion: match?.version,
      command: commandBody,
    });
  }

  if (!match) {
    return <main className="page">{error ? <p>{error}</p> : <p className="muted">Loading admin…</p>}</main>;
  }
  const view = replay(match);
  const liveUrl = `${origin}/live/${match.publicId}`;
  const scorerUrl = `${origin}/s/${match.scorerKey}`;

  return (
    <main className="page stack">
      <div className="spread">
        <h1>Admin</h1>
        <span className={`pill ${statusClass(view.status)}`}>{statusLabel(view.status)}</span>
      </div>
      <p>{match.teamA} vs {match.teamB}</p>
      <p className="muted">{view.score.runs}/{view.score.wickets} ({view.score.oversDisplay}) · version {match.version}</p>
      {view.result ? <p className="callout info">{view.result.text}</p> : null}
      <Link className="btn primary" href={`/a/${token}/score/${match.id}`}>Open scorer</Link>
      {error ? <p className="callout warn">{error}</p> : null}
      {notice ? <p className="callout info">{notice}</p> : null}

      <section className="card stack">
        <h2>Links</h2>
        <p className="small muted">The live link is for spectators. The scorer link can score this match only. This admin page stays on the organizer link.</p>
        <button className="btn" onClick={() => void act(`/api/v1/matches/${match.id}/publish`).then(() => setNotice("Live link is on"))}>Publish live link</button>
        <button className="btn" onClick={() => void shareOrCopy(match.title, liveUrl).then((result) => setNotice(result === "copied" ? "Live link copied" : liveUrl))}>Share live link</button>
        <button className="btn" onClick={() => void navigator.clipboard.writeText(scorerUrl).then(() => setNotice("Scorer link copied"))}>Copy scorer link</button>
        <button className="btn ghost" onClick={() => void act(`/api/v1/matches/${match.id}/unpublish`)}>Turn live link off</button>
        <button className="btn ghost" onClick={() => void act(`/api/v1/matches/${match.id}/rotate-link`)}>Replace live link</button>
        <p className="tiny muted">Visibility: {match.visibility}</p>
      </section>

      <section className="card stack">
        <h2>Teams</h2>
        <label className="field"><span>Team A</span><input value={teamA} onChange={(event) => setTeamA(event.target.value)} /></label>
        <label className="field"><span>Team B</span><input value={teamB} onChange={(event) => setTeamB(event.target.value)} /></label>
        <label className="field"><span>Venue</span><input value={venue} onChange={(event) => setVenue(event.target.value)} /></label>
        <button
          className="btn"
          onClick={() => void api(`/api/v1/matches/${match.id}`, token, {
            method: "PATCH",
            body: JSON.stringify({ teamA, teamB, venue, reason: "Renamed from admin" }),
          }).then((data) => setMatch((data as { match: MatchRecord }).match))}
        >
          Save names
        </button>
      </section>

      <section className="card stack">
        <h2>Corrections</h2>
        <label className="field"><span>Reason</span><input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Required for overrides" /></label>
        <label className="field"><span>Add or remove runs</span><input inputMode="numeric" value={runs} onChange={(event) => setRuns(event.target.value)} /></label>
        <button className="btn" onClick={() => void command({ type: "MANUAL_SCORE_ADJUSTMENT", runsDelta: Number(runs) || 0, wicketsDelta: 0, reason: reason || "Score adjustment" })}>
          Adjust score
        </button>
        <button className="btn" onClick={() => void command({ type: "UNDO" })}>Undo last action</button>
        <button className="btn" onClick={() => void command({ type: "PAUSE", reason })}>Pause</button>
        <button className="btn" onClick={() => void command({ type: "RESUME" })}>Resume</button>
        <button className="btn" onClick={() => void command({ type: "END_INNINGS", reason: reason || "Ended by admin" })}>End innings</button>
        <div className="grid-2">
          <button className="btn" onClick={() => void command({ type: "FINALIZE_RESULT", winner: "A", reason: reason || "Official result" })}>{match.teamA} won</button>
          <button className="btn" onClick={() => void command({ type: "FINALIZE_RESULT", winner: "B", reason: reason || "Official result" })}>{match.teamB} won</button>
          <button className="btn" onClick={() => void command({ type: "FINALIZE_RESULT", winner: "TIE", reason: reason || "Official result" })}>Tie</button>
          <button className="btn" onClick={() => void command({ type: "FINALIZE_RESULT", winner: "NO_RESULT", reason: reason || "No result" })}>No result</button>
        </div>
        <button className="btn" onClick={() => void command({ type: "REOPEN", reason: reason || "Reopened to correct the score" })}>Reopen match</button>
        <button className="btn danger" onClick={() => void command({ type: "ABANDON", reason: reason || "Abandoned" })}>Abandon</button>
      </section>

      <section className="card stack">
        <h2>Audit</h2>
        {match.audit.slice(-12).reverse().map((entry) => (
          <p key={entry.id} className="small"><strong>{entry.action}</strong> · {entry.summary}{entry.reason ? ` · ${entry.reason}` : ""}</p>
        ))}
        {match.audit.length === 0 ? <p className="muted">No admin notes yet.</p> : null}
      </section>
    </main>
  );
}
