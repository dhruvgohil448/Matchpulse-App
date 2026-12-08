"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/share";

export function MatchForm({ token, tournamentId }: { token: string; tournamentId?: string }) {
  const router = useRouter();
  const [teamA, setTeamA] = useState("");
  const [teamB, setTeamB] = useState("");
  const [overs, setOvers] = useState("10");
  const [squadSize, setSquadSize] = useState("11");
  const [venue, setVenue] = useState("");
  const [playersA, setPlayersA] = useState("");
  const [playersB, setPlayersB] = useState("");
  const [batting, setBatting] = useState<"A" | "B">("A");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api<{ match: { id: string } }>("/api/v1/matches", token, {
        method: "POST",
        body: JSON.stringify({
          teamA,
          teamB,
          overs: Number(overs),
          squadSize: Number(squadSize),
          venue,
          playersA,
          playersB,
          batting,
          tournamentId,
          freeHit: true,
        }),
      });
      router.push(`/a/${token}/score/${data.match.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the match");
      setBusy(false);
    }
  }

  return (
    <main className="page stack">
      <h1>Quick match</h1>
      <p className="muted">Add names later from the scorer if you want to start immediately.</p>
      <form className="stack" onSubmit={(event) => void submit(event)}>
        <label className="field"><span>Team A</span><input value={teamA} onChange={(event) => setTeamA(event.target.value)} required placeholder="Titans XI" /></label>
        <label className="field"><span>Team B</span><input value={teamB} onChange={(event) => setTeamB(event.target.value)} required placeholder="Warriors XI" /></label>
        <div className="grid-2">
          <label className="field"><span>Overs</span>
            <select value={overs} onChange={(event) => setOvers(event.target.value)}>
              {["5", "6", "8", "10", "20", "50"].map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label className="field"><span>Players a side</span>
            <select value={squadSize} onChange={(event) => setSquadSize(event.target.value)}>
              {["6", "8", "10", "11"].map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <label className="field"><span>Venue</span><input value={venue} onChange={(event) => setVenue(event.target.value)} placeholder="Optional" /></label>
        <p className="small">Who bats first?</p>
        <div className="grid-2">
          <button type="button" className={`btn${batting === "A" ? " primary" : ""}`} onClick={() => setBatting("A")}>{teamA || "Team A"}</button>
          <button type="button" className={`btn${batting === "B" ? " primary" : ""}`} onClick={() => setBatting("B")}>{teamB || "Team B"}</button>
        </div>
        <label className="field"><span>{teamA || "Team A"} players, one per line</span><textarea value={playersA} onChange={(event) => setPlayersA(event.target.value)} placeholder="Optional" /></label>
        <label className="field"><span>{teamB || "Team B"} players, one per line</span><textarea value={playersB} onChange={(event) => setPlayersB(event.target.value)} placeholder="Optional" /></label>
        {error ? <p className="callout warn">{error}</p> : null}
        <button className="btn primary wide" disabled={busy}>{busy ? "Starting…" : "Start scoring"}</button>
      </form>
    </main>
  );
}
