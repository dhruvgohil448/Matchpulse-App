"use client";

import { useEffect, useState } from "react";
import { Balls } from "@/components/balls";
import { formatRate, formatStrike } from "@/lib/domain/format";
import type { Celebration, PublicMatch } from "@/lib/domain/types";
import { inningsLabel, shareOrCopy, statusClass, statusLabel, updatedLabel } from "@/lib/share";

type Tab = "live" | "scorecard" | "overs" | "info";

export function LiveView({ initial }: { initial: PublicMatch }) {
  const [match, setMatch] = useState(initial);
  const [tab, setTab] = useState<Tab>("live");
  const [linkState, setLinkState] = useState<"ok" | "off" | "error">("ok");
  const [flash, setFlash] = useState<Celebration | null>(null);
  const [banner, setBanner] = useState("");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let stopped = false;
    let timer = 0;
    let seen = initial.lastSignal?.eventId ?? null;
    let booted = false;
    const pull = async () => {
      if (stopped) return;
      if (document.visibilityState === "hidden") {
        timer = window.setTimeout(pull, 4000);
        return;
      }
      try {
        const response = await fetch(`/api/v1/public/matches/${initial.publicId}`, { cache: "no-store" });
        if (response.status === 404 || response.status === 410) {
          setLinkState("off");
          return;
        }
        if (!response.ok) throw new Error("offline");
        if (stopped) return;
        const data = (await response.json()) as { match: PublicMatch };
        if (!booted) {
          booted = true;
          seen = data.match.lastSignal?.eventId ?? seen;
        } else if (data.match.lastSignal && data.match.lastSignal.eventId !== seen) {
          seen = data.match.lastSignal.eventId;
          const celebration = data.match.lastSignal.celebration;
          if (celebration !== "NONE") {
            setFlash(celebration === "MILESTONE" ? "MILESTONE" : celebration);
            setBanner(
              data.match.lastSignal.milestone
                ? `${data.match.lastSignal.milestone}`
                : celebration === "CORRECTION"
                  ? "Score corrected"
                  : celebration === "FOUR"
                    ? "FOUR"
                    : celebration === "SIX"
                      ? "SIX"
                      : celebration === "WICKET"
                        ? "WICKET"
                        : celebration === "RESULT"
                          ? "RESULT"
                          : "",
            );
            window.setTimeout(() => {
              setFlash(null);
              setBanner("");
            }, 700);
          }
        }
        setMatch(data.match);
        setLinkState("ok");
      } catch {
        setLinkState("error");
      }
      const delay = match.status === "LIVE" || match.status === "PAUSED" ? 1500 : 20000;
      timer = window.setTimeout(pull, delay);
    };
    timer = window.setTimeout(pull, 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        window.clearTimeout(timer);
        void pull();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    const clock = window.setInterval(() => setNow(Date.now()), 5000);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearInterval(clock);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [initial.publicId, initial.lastSignal?.eventId, match.status]);

  async function share() {
    const url = window.location.href;
    const result = await shareOrCopy(`${match.teamA} vs ${match.teamB}`, url);
    if (result === "manual") setBanner(url);
  }

  if (linkState === "off") {
    return (
      <main className="page solo frame">
        <h1>Link unavailable</h1>
        <p className="muted">This live link is turned off or has been replaced.</p>
      </main>
    );
  }

  const flashClass =
    flash === "FOUR" ? "flash-four" : flash === "SIX" ? "flash-six" : flash === "WICKET" ? "flash-wicket" : flash === "CORRECTION" ? "flash-correction" : "";
  const limit = match.rules.oversPerInnings > 0 ? ` / ${match.rules.oversPerInnings}` : "";

  return (
    <main className="page solo frame stack">
      <p className="sr-only" aria-live="polite">
        {match.battingTeamName} {match.score.runs} for {match.score.wickets}
      </p>
      <header className="spread">
        <div className="row">
          <span className="logo-mark">MP</span>
          <strong>MatchPulse</strong>
        </div>
        <div className="row">
          <span className={`pill ${statusClass(match.status)}`}><i /> {statusLabel(match.status)}</span>
          <button className="btn" onClick={() => void share()}>Share</button>
        </div>
      </header>
      <p className="small muted">{match.title}</p>
      <section className={`hero ${flashClass}`}>
        <div className="spread" style={{ textAlign: "left", marginBottom: 8 }}>
          <div>
            <p className="tiny">{match.battingTeamName}</p>
            <p className="hero-score" style={{ fontSize: 42 }}>{match.score.runs}<span>/{match.score.wickets}</span></p>
            <p className="hero-sub">{match.score.oversDisplay}{limit}</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <p className="tiny">{match.bowlingTeamName}</p>
            <p className="hero-sub">{match.inningsNumber > 1 ? "Bowling" : "Yet to bat"}</p>
          </div>
        </div>
        <p className="hero-sub">{match.inningsNumber ? inningsLabel(match.inningsNumber) : "Yet to start"}</p>
        <div className="hero-meta">
          <span>CRR {formatRate(match.crr)}</span>
          {match.chase ? <span>Need {match.chase.need}{match.chase.ballsLeft !== null ? ` off ${match.chase.ballsLeft}` : ""} · RRR {formatRate(match.chase.requiredRate)}</span> : null}
          <span>{linkState === "error" ? "Reconnecting" : updatedLabel(match.updatedAt, now)}</span>
        </div>
        {banner ? <div className={`banner ${flash === "SIX" ? "six" : flash === "WICKET" ? "wicket" : flash === "FOUR" ? "four" : "correction"}`}>{banner}</div> : null}
        {match.result ? <p style={{ marginTop: 10, fontWeight: 800 }}>{match.result.text}</p> : null}
      </section>
      <Balls chips={match.thisOver} label="This over" />
      {match.partial ? <p className="small muted">Some player figures are incomplete because the total was adjusted.</p> : null}
      <div className="tabs" role="tablist">
        {(["live", "scorecard", "overs", "info"] as Tab[]).map((item) => (
          <button key={item} className={`tab${tab === item ? " active" : ""}`} onClick={() => setTab(item)} role="tab" aria-selected={tab === item}>
            {item === "live" ? "Live" : item === "scorecard" ? "Scorecard" : item === "overs" ? "Overs" : "Info"}
          </button>
        ))}
      </div>
      {tab === "live" ? (
        <section className="card stack">
          {match.striker ? <p><strong>{match.striker.name}{match.striker.onStrike ? " *" : ""}</strong> {match.striker.runs} ({match.striker.balls})</p> : null}
          {match.nonStriker ? <p><strong>{match.nonStriker.name}</strong> {match.nonStriker.runs} ({match.nonStriker.balls})</p> : null}
          {match.bowler ? <p className="muted">{match.bowler.name} {match.bowler.line}</p> : null}
          {match.commentary.map((line) => <p key={line.id} className="comment">{line.text}</p>)}
          {match.commentary.length === 0 ? <p className="muted">The ball-by-ball updates will appear here.</p> : null}
        </section>
      ) : null}
      {tab === "scorecard" ? (
        <div className="stack">
          {match.innings.map((innings) => (
            <section key={innings.number} className="card">
              <h2>{innings.battingName} · {innings.runs}/{innings.wickets} ({innings.oversDisplay})</h2>
              <table className="score-table">
                <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
                <tbody>
                  {innings.batters.map((batter) => (
                    <tr key={batter.playerId}>
                      <td>{batter.name}{batter.dismissal ? <span className="muted"> {batter.dismissal}</span> : batter.onStrike ? " *" : ""}</td>
                      <td>{batter.runs}</td><td>{batter.balls}</td><td>{batter.fours}</td><td>{batter.sixes}</td>
                      <td>{formatStrike(batter.strikeRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small muted" style={{ margin: "8px 0" }}>
                Extras {innings.extras.total} (wd {innings.extras.wide}, nb {innings.extras.noBall}, b {innings.extras.bye}, lb {innings.extras.legBye}, p {innings.extras.penalty})
              </p>
              <table className="score-table">
                <thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
                <tbody>
                  {innings.bowlers.map((bowler) => (
                    <tr key={bowler.playerId}>
                      <td>{bowler.name}</td>
                      <td>{bowler.line.split("-")[0]}</td>
                      <td>{bowler.runs}</td>
                      <td>{bowler.wickets}</td>
                      <td>{formatRate(bowler.economy)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {innings.fallOfWickets.length > 0 ? (
                <p className="small" style={{ marginTop: 8 }}>Fall of wickets: {innings.fallOfWickets.map((item) => `${item.score} ${item.name}`).join(", ")}</p>
              ) : null}
            </section>
          ))}
        </div>
      ) : null}
      {tab === "overs" ? (
        <div className="stack">
          {match.innings.map((innings) => {
            const groups = new Map<number, typeof innings.balls>();
            for (const ball of innings.balls) {
              const list = groups.get(ball.overIndex) ?? [];
              list.push(ball);
              groups.set(ball.overIndex, list);
            }
            return (
              <section key={innings.number} className="card stack">
                <h2>{innings.battingName}</h2>
                {[...groups.entries()].map(([index, balls]) => (
                  <div key={index}>
                    <p className="tiny muted">Over {index + 1}</p>
                    <Balls chips={balls} label={`Over ${index + 1}`} />
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      ) : null}
      {tab === "info" ? (
        <section className="card stack">
          <p><strong>Venue</strong><br />{match.venue || "Not set"}</p>
          <p><strong>Toss</strong><br />{match.toss || "Not recorded"}</p>
          <p><strong>Rules</strong><br />{match.rules.oversPerInnings || "Unlimited"} overs, {match.rules.ballsPerOver} balls an over. Wide {match.rules.wideRuns}, no-ball {match.rules.noBallRuns}. Free hit {match.rules.freeHit ? "on" : "off"}.</p>
          <p className="small muted">Anyone with this link can watch. Scoring stays on a separate organizer link.</p>
        </section>
      ) : null}
    </main>
  );
}

export function LiveUnavailable({ message }: { message: string }) {
  return (
    <main className="page solo frame stack">
      <span className="logo-mark">MP</span>
      <h1>Match unavailable</h1>
      <p className="muted">{message}</p>
    </main>
  );
}
