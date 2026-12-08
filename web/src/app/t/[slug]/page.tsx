import type { Metadata } from "next";
import Link from "next/link";
import { HttpError } from "@/server/http";
import { readPublicTournament } from "@/server/store";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const data = await readPublicTournament(slug);
    return { title: data.tournament.name, description: `Fixtures and standings for ${data.tournament.name}` };
  } catch {
    return { title: "Tournament" };
  }
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const data = await readPublicTournament(slug);
    return (
      <main className="page solo frame stack">
        <div className="row"><span className="logo-mark">MP</span><strong>MatchPulse</strong></div>
        <h1>{data.tournament.name}</h1>
        <p className="muted">{data.tournament.venue || "Local tournament"} · {data.tournament.format.replaceAll("_", " ").toLowerCase()}</p>
        <section className="card" style={{ overflowX: "auto" }}>
          <h2>Standings</h2>
          <table className="score-table">
            <thead><tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>Pts</th><th>NRR</th></tr></thead>
            <tbody>
              {data.standings.map((row) => (
                <tr key={row.team}>
                  <td>{row.team}</td><td>{row.played}</td><td>{row.won}</td><td>{row.lost}</td><td>{row.points}</td><td>{row.nrr.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="stack">
          <h2>Matches</h2>
          {data.matches.length === 0 ? <p className="muted">Fixtures appear here once they are published.</p> : null}
          {data.matches.map((match) => (
            <Link key={match.id} href={match.path} className="list-btn">
              <strong>{match.title}</strong>
              <span className="muted">{match.result?.text ?? `${match.score.runs}/${match.score.wickets} (${match.score.oversDisplay})`}</span>
            </Link>
          ))}
        </section>
      </main>
    );
  } catch (error) {
    const message = error instanceof HttpError ? error.message : "This tournament is not public.";
    return (
      <main className="page solo frame stack">
        <h1>Tournament unavailable</h1>
        <p className="muted">{message}</p>
      </main>
    );
  }
}
