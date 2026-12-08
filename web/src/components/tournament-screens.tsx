"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Pairing } from "@/lib/domain/fixtures";
import type { Registration, Tournament } from "@/lib/domain/types";
import type { StandingRow } from "@/lib/domain/standings";
import { api, statusLabel } from "@/lib/share";

export function TournamentList({ token }: { token: string }) {
  const [items, setItems] = useState<Array<{ id: string; name: string; format: string; slug: string }>>([]);
  useEffect(() => {
    void api<{ tournaments: Array<{ id: string; name: string; format: string; slug: string }> }>("/api/v1/tournaments", token)
      .then((data) => setItems(data.tournaments))
      .catch(() => setItems([]));
  }, [token]);
  return (
    <main className="page stack">
      <div className="spread">
        <h1>Tournaments</h1>
        <Link className="btn primary" href={`/a/${token}/tournament/new`}>New</Link>
      </div>
      {items.length === 0 ? <p className="muted">Create a tournament to register players, make fixtures and publish a table.</p> : null}
      {items.map((item) => (
        <Link key={item.id} href={`/a/${token}/tournament/${item.id}`} className="list-btn">
          <strong>{item.name}</strong>
          <span className="muted">{item.format.replaceAll("_", " ").toLowerCase()}</span>
        </Link>
      ))}
    </main>
  );
}

export function TournamentForm({ token }: { token: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [format, setFormat] = useState("ROUND_ROBIN");
  const [teams, setTeams] = useState("");
  const [venue, setVenue] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      const data = await api<{ tournament: Tournament }>("/api/v1/tournaments", token, {
        method: "POST",
        body: JSON.stringify({ name, format, teams, venue }),
      });
      router.push(`/a/${token}/tournament/${data.tournament.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the tournament");
    }
  }

  return (
    <main className="page stack">
      <h1>New tournament</h1>
      <form className="stack" onSubmit={(event) => void submit(event)}>
        <label className="field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} required /></label>
        <label className="field"><span>Format</span>
          <select value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="ROUND_ROBIN">Round robin</option>
            <option value="KNOCKOUT">Knockout</option>
            <option value="CUSTOM">Custom fixtures</option>
          </select>
        </label>
        <label className="field"><span>Venue</span><input value={venue} onChange={(event) => setVenue(event.target.value)} /></label>
        <label className="field"><span>Teams, one per line</span><textarea value={teams} onChange={(event) => setTeams(event.target.value)} placeholder={"Titans XI\nWarriors XI\nStrikers\nRoyals"} /></label>
        {error ? <p className="callout warn">{error}</p> : null}
        <button className="btn primary">Create tournament</button>
      </form>
    </main>
  );
}

interface DeskData {
  tournament: Tournament;
  matches: Array<{ id: string; title: string; status: string; publicId: string; visibility: string }>;
  standings: StandingRow[];
  publicPath: string;
}

export function TournamentDesk({ token, id }: { token: string; id: string }) {
  const [data, setData] = useState<DeskData | null>(null);
  const [fixtures, setFixtures] = useState<Pairing[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [team, setTeam] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [origin, setOrigin] = useState("");

  async function load() {
    const next = await api<DeskData>(`/api/v1/tournaments/${id}`, token);
    setOrigin(window.location.origin);
    setData(next);
  }

  useEffect(() => {
    void load().catch((caught) => setError(caught instanceof Error ? caught.message : "Could not load tournament"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!data) return <main className="page">{error || "Loading tournament…"}</main>;
  const publicUrl = `${origin}${data.publicPath}`;
  const hook = `${origin}/api/v1/public/forms/${data.tournament.formSecret}`;

  return (
    <main className="page stack">
      <h1>{data.tournament.name}</h1>
      <p className="muted">{data.tournament.format.replaceAll("_", " ")} · {data.tournament.teamNames.length} teams</p>
      {error ? <p className="callout warn">{error}</p> : null}
      {notice ? <p className="callout info">{notice}</p> : null}
      <button className="btn primary" onClick={() => void navigator.clipboard.writeText(publicUrl).then(() => setNotice("Tournament link copied"))}>
        Copy public tournament link
      </button>
      <p className="tiny">{publicUrl}</p>

      <section className="card stack">
        <h2>Standings</h2>
        <div style={{ overflowX: "auto" }}>
          <table className="score-table">
            <thead><tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr></thead>
            <tbody>
              {data.standings.map((row) => (
                <tr key={row.team}><td>{row.team}</td><td>{row.played}</td><td>{row.won}</td><td>{row.lost}</td><td>{row.tied}</td><td>{row.points}</td><td>{row.nrr.toFixed(3)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card stack">
        <h2>Fixtures</h2>
        <button className="btn" onClick={() => void api<{ fixtures: Pairing[] }>(`/api/v1/tournaments/${id}/fixtures/preview`, token, { method: "POST", body: "{}" }).then((result) => setFixtures(result.fixtures))}>
          Preview fixtures
        </button>
        {fixtures.length > 0 ? <p className="small">{fixtures.filter((fixture) => !fixture.note).length} playable matches, {fixtures.filter((fixture) => fixture.note).length} notes.</p> : null}
        <button
          className="btn primary"
          onClick={() => void api(`/api/v1/tournaments/${id}/fixtures/commit`, token, {
            method: "POST",
            body: JSON.stringify({ fixtures, overs: 10, squadSize: 11 }),
          }).then(() => load()).then(() => setNotice("Fixtures saved")).catch((caught) => setError(caught instanceof Error ? caught.message : "Could not save fixtures"))}
        >
          Save fixtures as matches
        </button>
        {data.matches.map((match) => (
          <div key={match.id} className="spread">
            <span>{match.title}<br /><span className="tiny muted">{statusLabel(match.status)} · {match.visibility}</span></span>
            <Link className="btn" href={`/a/${token}/score/${match.id}`}>Score</Link>
          </div>
        ))}
        <Link className="btn" href={`/a/${token}/match/new`}>Add a match manually</Link>
      </section>

      <section className="card stack">
        <h2>Registrations</h2>
        <label className="field"><span>Player</span><input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label className="field"><span>Phone, kept private</span><input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" /></label>
        <label className="field"><span>Team</span>
          <input value={team} onChange={(event) => setTeam(event.target.value)} list="teams" />
        </label>
        <datalist id="teams">{data.tournament.teamNames.map((item) => <option key={item} value={item} />)}</datalist>
        <button className="btn" onClick={() => void api(`/api/v1/tournaments/${id}/registrations`, token, { method: "POST", body: JSON.stringify({ name, phone, team }) }).then(() => { setName(""); setPhone(""); return load(); })}>Add player</button>
        {data.tournament.registrations.map((item) => (
          <RegistrationRow key={item.id} item={item} onChange={(status) => void api(`/api/v1/tournaments/${id}/registrations/${item.id}`, token, { method: "PATCH", body: JSON.stringify({ status }) }).then(() => load())} />
        ))}
        <p className="small muted">Form import URL. Send JSON with responseId, name, phone and team. The phone number is not shown on the public page.</p>
        <p className="tiny" style={{ wordBreak: "break-all" }}>{hook}</p>
      </section>
    </main>
  );
}

function RegistrationRow({ item, onChange }: { item: Registration; onChange: (status: Registration["status"]) => void }) {
  return (
    <div className="spread">
      <span>{item.name}{item.team ? ` · ${item.team}` : ""}<br /><span className="tiny muted">{item.status}{item.phone ? " · phone saved" : ""}</span></span>
      <span className="row">
        <button className="btn" onClick={() => onChange("APPROVED")}>Approve</button>
        <button className="btn ghost" onClick={() => onChange("REJECTED")}>Reject</button>
      </span>
    </div>
  );
}
