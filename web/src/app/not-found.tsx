import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page solo frame stack">
      <h1>Page not found</h1>
      <p className="muted">Check the link and open it again in Safari or Chrome.</p>
      <Link className="btn" href="/">MatchPulse home</Link>
    </main>
  );
}
