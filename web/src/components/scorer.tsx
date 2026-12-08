"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Balls } from "@/components/balls";
import { emptyDelivery, reduce, replay } from "@/lib/domain/engine";
import { formatRate, formatStrike } from "@/lib/domain/format";
import type { Command, DeliveryInput, DismissalType, MatchRecord } from "@/lib/domain/types";
import { api, inningsLabel, shareOrCopy, statusClass, statusLabel } from "@/lib/share";

type Queued = { clientEventId: string; command: Command };
type Sheet =
  | null
  | { kind: "wicket" }
  | { kind: "bye" }
  | { kind: "other" }
  | { kind: "more" }
  | { kind: "bowler" }
  | { kind: "rename"; playerId: string; name: string }
  | { kind: "end" }
  | { kind: "edit" };

const WICKETS: { type: DismissalType; label: string }[] = [
  { type: "BOWLED", label: "Bowled" },
  { type: "CAUGHT", label: "Caught" },
  { type: "LBW", label: "LBW" },
  { type: "STUMPED", label: "Stumped" },
  { type: "HIT_WICKET", label: "Hit wicket" },
  { type: "RUN_OUT", label: "Run out" },
];

export function Scorer({
  mode,
  token = null,
  matchId,
  scorerKey,
  backHref,
}: {
  mode: "admin" | "scorer";
  token?: string | null;
  matchId?: string;
  scorerKey?: string;
  backHref: string;
}) {
  const baseRef = useRef<MatchRecord | null>(null);
  const pendingRef = useRef<Queued[]>([]);
  const sendingRef = useRef(false);
  const offlineRef = useRef(false);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [offline, setOffline] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [runOutRuns, setRunOutRuns] = useState(0);
  const [byeKind, setByeKind] = useState<"bye" | "legBye">("bye");
  const [bowlerName, setBowlerName] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [ready, setReady] = useState(false);

  const loadPath = mode === "admin" ? `/api/v1/matches/${matchId}` : `/api/v1/scorer/${scorerKey}`;
  const commandPath = mode === "admin" ? `/api/v1/matches/${matchId}/commands` : `/api/v1/scorer/${scorerKey}/commands`;
  const publishPath = mode === "admin" ? `/api/v1/matches/${matchId}/publish` : `/api/v1/scorer/${scorerKey}/publish`;

  function rerender() {
    setTick((value) => value + 1);
  }

  function queueKey(id: string) {
    return `mp-queue:${id}`;
  }

  function persist() {
    const id = baseRef.current?.id;
    if (!id) return;
    sessionStorage.setItem(queueKey(id), JSON.stringify(pendingRef.current));
  }

  function projected() {
    let current = baseRef.current;
    if (!current) return null;
    for (const item of pendingRef.current) {
      current = reduce(current, item.command);
    }
    return current;
  }

  async function flush() {
    if (sendingRef.current || !baseRef.current) return;
    const next = pendingRef.current[0];
    if (!next) return;
    sendingRef.current = true;
    try {
      const data = await api<{ match: MatchRecord }>(commandPath, token, {
        method: "POST",
        body: JSON.stringify({
          clientEventId: next.clientEventId,
          expectedVersion: baseRef.current.version,
          command: next.command,
        }),
      });
      baseRef.current = data.match;
      pendingRef.current = pendingRef.current.filter((item) => !data.match.receipts[item.clientEventId]);
      offlineRef.current = false;
      setOffline(false);
      setError("");
      persist();
      rerender();
    } catch (caught) {
      const status = caught instanceof Error && "status" in caught ? Number((caught as { status?: number }).status) : 0;
      if (status === 409 || status === 422) {
        await reload({ keepPending: status === 409 });
        if (status === 422) {
          pendingRef.current = pendingRef.current.filter((item) => item.clientEventId !== next.clientEventId);
          persist();
          setError(caught instanceof Error ? caught.message : "That ball was not accepted");
        }
      } else {
        offlineRef.current = true;
        setOffline(true);
        window.setTimeout(() => void flush(), 2000);
      }
    } finally {
      sendingRef.current = false;
      if (pendingRef.current.length > 0 && !offlineRef.current) void flush();
    }
  }

  async function reload(options?: { keepPending?: boolean }) {
    const data = await api<{ match: MatchRecord }>(loadPath, token);
    baseRef.current = data.match;
    const saved = sessionStorage.getItem(queueKey(data.match.id));
    const queued = saved ? (JSON.parse(saved) as Queued[]) : pendingRef.current;
    pendingRef.current = (options?.keepPending === false ? pendingRef.current : queued).filter(
      (item) => !data.match.receipts[item.clientEventId],
    );
    persist();
    setReady(true);
    rerender();
    void flush();
  }

  useEffect(() => {
    void reload().catch((caught) => {
      setReady(true);
      setError(caught instanceof Error ? caught.message : "Could not open this match");
    });
    // The scorer link does not change during a session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadPath]);

  function send(command: Command) {
    if (!baseRef.current) return;
    try {
      const draft = projected();
      if (!draft) return;
      reduce(draft, command);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That action is not available");
      return;
    }
    pendingRef.current.push({ clientEventId: crypto.randomUUID(), command });
    setError("");
    persist();
    rerender();
    if (localStorage.getItem("mp-haptics") !== "off" && command.type === "RECORD_DELIVERY") {
      const kind = command.delivery.dismissal ? 35 : command.delivery.boundary === "SIX" ? 20 : 12;
      navigator.vibrate?.(kind);
    }
    void flush();
  }

  function deliver(delivery: Partial<DeliveryInput>) {
    send({ type: "RECORD_DELIVERY", delivery: emptyDelivery(delivery) });
    setSheet(null);
  }

  async function share() {
    if (!baseRef.current) return;
    try {
      const data = await api<{ path: string; match: MatchRecord }>(publishPath, token, { method: "POST", body: "{}" });
      baseRef.current = data.match;
      rerender();
      const url = `${window.location.origin}${data.path}`;
      const result = await shareOrCopy(baseRef.current.title, url);
      if (result === "copied") setNotice("Live link copied");
      if (result === "manual") setNotice(url);
      if (result === "shared") setNotice("Share sheet opened");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not publish the live link");
    }
  }

  void tick;
  const match = baseRef.current;
  let view = null as ReturnType<typeof replay> | null;
  let projectionError = "";
  if (match) {
    try {
      const current = projected();
      view = current ? replay(current) : null;
    } catch (caught) {
      projectionError = caught instanceof Error ? caught.message : "Score is out of date";
      view = replay(match);
    }
  }

  if (!ready) {
    return (
      <main className="scorer-screen">
        <p className="muted">Opening scorer…</p>
      </main>
    );
  }
  if (!match || !view) {
    return (
      <main className="page solo frame">
        <p>{error || "This scoring link is not available."}</p>
        <Link className="btn" href={backHref}>Back</Link>
      </main>
    );
  }

  const live = view.status === "LIVE";
  const rules = match.rules;
  const oversLimit = rules.oversPerInnings > 0 ? ` / ${rules.oversPerInnings}` : "";
  const batting = view.current;

  return (
    <main className="scorer-screen frame">
      <p className="sr-only" aria-live="polite">
        {view.battingTeamName} {view.score.runs} for {view.score.wickets}, {view.score.oversDisplay} overs
      </p>
      <header className="score-head">
        <Link href={backHref} className="btn ghost" aria-label="Back">‹</Link>
        <span className={`pill ${statusClass(view.status)}`}><i /> {statusLabel(view.status)}</span>
        <div className="grow" />
        <button className="btn primary" onClick={() => void share()}>Share Live</button>
      </header>
      <p className="small muted" style={{ margin: "4px 0 8px" }}>{match.teamA} vs {match.teamB}</p>

      <section className="hero">
        <p className="hero-score">{view.score.runs}<span>/{view.score.wickets}</span></p>
        <p className="hero-sub">
          {view.score.oversDisplay}{oversLimit} overs
          {batting ? ` · ${inningsLabel(batting.number)}` : ""}
        </p>
        <div className="hero-meta">
          <span>CRR {formatRate(view.crr)}</span>
          {view.chase ? (
            <span>Need {view.chase.need}{view.chase.ballsLeft !== null ? ` off ${view.chase.ballsLeft}` : ""}</span>
          ) : null}
        </div>
      </section>

      <div className="scorer-body stack" style={{ marginTop: 12 }}>
        {view.result ? <div className="callout info"><strong>{view.result.text}</strong></div> : null}
        {view.freeHit && live ? <div className="callout warn">Free hit</div> : null}
        {offline || pendingRef.current.length > 0 ? (
          <div className="callout warn">
            {offline ? "Offline" : "Sending"} · {pendingRef.current.length} pending
          </div>
        ) : (
          <p className="tiny muted">Synced · version {match.version}</p>
        )}
        {error || projectionError ? <p className="callout warn">{error || projectionError}</p> : null}
        {notice ? <p className="callout info">{notice}</p> : null}

        {view.status === "INNINGS_BREAK" ? (
          <button
            className="btn primary wide"
            onClick={() => send({ type: "START_INNINGS", batting: batting?.batting === "A" ? "B" : "A" })}
          >
            Start {batting?.batting === "A" ? match.teamB : match.teamA} chase
            {batting ? ` · target ${batting.runs + 1}` : ""}
          </button>
        ) : null}
        {view.status === "PAUSED" ? (
          <button className="btn primary wide" onClick={() => send({ type: "RESUME" })}>Resume scoring</button>
        ) : null}

        {batting && !batting.closed ? (
          <section className="card">
            <table className="score-table">
              <thead>
                <tr><th>Batter</th><th>R</th><th>B</th><th>SR</th></tr>
              </thead>
              <tbody>
                {[view.striker, view.nonStriker].filter(Boolean).map((batter) => (
                  <tr key={batter!.playerId}>
                    <td>
                      <button
                        className="name-btn"
                        onClick={() => {
                          setRenameValue(batter!.name);
                          setSheet({ kind: "rename", playerId: batter!.playerId, name: batter!.name });
                        }}
                      >
                        {batter!.name}{batter!.onStrike ? " *" : ""}
                      </button>
                    </td>
                    <td>{batter!.runs}</td>
                    <td>{batter!.balls}</td>
                    <td>{formatStrike(batter!.strikeRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="name-btn" style={{ marginTop: 8 }} onClick={() => { setBowlerName(view.bowler?.name ?? ""); setSheet({ kind: "bowler" }); }}>
              Bowler: {view.bowler?.name ?? "Select"} {view.bowler ? view.bowler.line : ""}
            </button>
            <div style={{ marginTop: 10 }}>
              <p className="tiny muted" style={{ marginBottom: 6 }}>This over</p>
              <Balls chips={view.thisOver} label="This over" />
            </div>
          </section>
        ) : null}
      </div>

      {live ? (
        <div className="keypad">
          {view.promptBowler ? <p className="tiny">Over complete. Change the bowler from More, or keep going.</p> : null}
          <div className="keys">
            {["0", "1", "2", "3", "4", "5", "6", "W"].map((key) => (
              <button
                key={key}
                className={`key${key === "4" ? " four" : ""}${key === "6" ? " six" : ""}${key === "W" ? " wicket" : ""}`}
                onClick={() => {
                  if (key === "W") setSheet({ kind: "wicket" });
                  else {
                    const runs = Number(key);
                    deliver({ batRuns: runs, boundary: runs === 4 ? "FOUR" : runs === 6 ? "SIX" : null });
                  }
                }}
              >
                {key}
              </button>
            ))}
          </div>
          <div className="grid-2">
            <button className="btn" onClick={() => deliver({ extras: { wide: Math.max(1, rules.wideRuns), noBall: 0, bye: 0, legBye: 0, penalty: 0 } })}>
              Wide +{rules.wideRuns}
            </button>
            <button className="btn" onClick={() => deliver({ extras: { wide: 0, noBall: Math.max(1, rules.noBallRuns), bye: 0, legBye: 0, penalty: 0 } })}>
              No-ball +{rules.noBallRuns}
            </button>
            <button className="btn" onClick={() => setSheet({ kind: "bye" })}>Byes / LB</button>
            <button className="btn" onClick={() => setSheet({ kind: "other" })}>Other</button>
          </div>
          <div className="grid-2" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
            <button className="btn" onClick={() => send({ type: "UNDO" })}>Undo</button>
            <button className="btn" onClick={() => setSheet({ kind: "edit" })}>Edit</button>
            <button className="btn" onClick={() => setSheet({ kind: "more" })}>More</button>
          </div>
        </div>
      ) : null}

      {sheet ? (
        <div className="sheet" role="presentation" onClick={() => setSheet(null)}>
          <div className="sheet-card stack" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            {sheet.kind === "wicket" ? (
              <>
                <h2>Wicket</h2>
                <div className="grid-2">
                  {WICKETS.filter((item) => item.type !== "RUN_OUT").map((item) => (
                    <button
                      key={item.type}
                      className="btn"
                      onClick={() => {
                        if (item.type === "RUN_OUT") return;
                        const playerId = view.striker?.playerId;
                        if (!playerId) return;
                        deliver({ dismissal: { type: item.type, playerId } });
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <p className="small muted">Run out</p>
                <div className="row">
                  {[0, 1, 2, 3].map((runs) => (
                    <button key={runs} className={`btn${runOutRuns === runs ? " primary" : ""}`} onClick={() => setRunOutRuns(runs)}>{runs}</button>
                  ))}
                </div>
                <div className="grid-2">
                  {[view.striker, view.nonStriker].filter(Boolean).map((batter) => (
                    <button
                      key={batter!.playerId}
                      className="btn danger"
                      onClick={() => deliver({
                        batRuns: runOutRuns,
                        dismissal: { type: "RUN_OUT", playerId: batter!.playerId },
                      })}
                    >
                      {batter!.name}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
            {sheet.kind === "bye" ? (
              <>
                <h2>Byes</h2>
                <div className="grid-2">
                  <button className={`btn${byeKind === "bye" ? " primary" : ""}`} onClick={() => setByeKind("bye")}>Byes</button>
                  <button className={`btn${byeKind === "legBye" ? " primary" : ""}`} onClick={() => setByeKind("legBye")}>Leg byes</button>
                </div>
                <div className="grid-2">
                  {[1, 2, 3, 4].map((runs) => (
                    <button
                      key={runs}
                      className="btn"
                      onClick={() => deliver({
                        extras: {
                          wide: 0,
                          noBall: 0,
                          bye: byeKind === "bye" ? runs : 0,
                          legBye: byeKind === "legBye" ? runs : 0,
                          penalty: 0,
                        },
                      })}
                    >
                      {runs}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
            {sheet.kind === "other" ? (
              <>
                <h2>Penalty or other runs</h2>
                <div className="grid-2">
                  {[1, 2, 3, 4, 5].map((runs) => (
                    <button key={runs} className="btn" onClick={() => deliver({ extras: { wide: 0, noBall: 0, bye: 0, legBye: 0, penalty: runs } })}>
                      Penalty {runs}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
            {sheet.kind === "bowler" ? (
              <>
                <h2>Bowler</h2>
                <label className="field"><span>Name</span>
                  <input value={bowlerName} onChange={(event) => setBowlerName(event.target.value)} />
                </label>
                <button className="btn primary" onClick={() => { send({ type: "SELECT_BOWLER", name: bowlerName }); setSheet(null); }}>Save bowler</button>
                <div className="stack">
                  {match.players.filter((player) => player.team === batting?.bowling).slice(0, 8).map((player) => (
                    <button key={player.id} className="btn" onClick={() => { send({ type: "SELECT_BOWLER", playerId: player.id }); setSheet(null); }}>
                      {player.name}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
            {sheet.kind === "rename" ? (
              <>
                <h2>Batter name</h2>
                <label className="field"><span>Name</span>
                  <input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
                </label>
                <button className="btn primary" onClick={() => { send({ type: "RENAME_PLAYER", playerId: sheet.playerId, name: renameValue }); setSheet(null); }}>Save</button>
              </>
            ) : null}
            {sheet.kind === "edit" ? (
              <>
                <h2>Edit a ball</h2>
                <p className="small muted">Replaces that delivery with the runs you choose. Use Undo for the last ball.</p>
                {view.thisOver.length === 0 ? <p>No balls in this over.</p> : null}
                {view.thisOver.map((chip) => (
                  <div key={chip.id} className="spread">
                    <span className={`chip ${chip.kind}`}>{chip.label}</span>
                    <span className="row">
                      {[0, 1, 2, 4, 6].map((runs) => (
                        <button
                          key={runs}
                          className="chip-btn"
                          onClick={() => {
                            send({
                              type: "CORRECT_DELIVERY",
                              targetEventId: chip.id,
                              delivery: emptyDelivery({ batRuns: runs, boundary: runs === 4 ? "FOUR" : runs === 6 ? "SIX" : null }),
                            });
                            setSheet(null);
                          }}
                        >
                          {runs}
                        </button>
                      ))}
                    </span>
                  </div>
                ))}
              </>
            ) : null}
            {sheet.kind === "more" ? (
              <>
                <h2>More</h2>
                <button className="btn" onClick={() => { send({ type: "SWAP_STRIKE" }); setSheet(null); }}>Swap strike</button>
                <button className="btn" onClick={() => { setBowlerName(view.bowler?.name ?? ""); setSheet({ kind: "bowler" }); }}>Change bowler</button>
                <button className="btn" onClick={() => { send({ type: "PAUSE", reason: "Paused by scorer" }); setSheet(null); }}>Pause</button>
                <button className="btn danger" onClick={() => setSheet({ kind: "end" })}>End innings</button>
                {mode === "admin" && matchId ? <Link className="btn" href={`/a/${token}/match/${matchId}`}>Open admin</Link> : null}
              </>
            ) : null}
            {sheet.kind === "end" ? (
              <>
                <h2>End this innings?</h2>
                <button className="btn danger" onClick={() => { send({ type: "END_INNINGS", reason: "Ended by scorer" }); setSheet(null); }}>End innings</button>
                <button className="btn ghost" onClick={() => setSheet(null)}>Keep scoring</button>
              </>
            ) : null}
            <button className="btn ghost" onClick={() => setSheet(null)}>Close</button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
