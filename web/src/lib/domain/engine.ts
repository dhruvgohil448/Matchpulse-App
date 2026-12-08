import { bowlerLine, economy, formatRate, oversDisplay, plural, runRate, strikeRate, teamRuns } from "./format";
import type {
  BallChip,
  BatterFigure,
  BowlerFigure,
  Command,
  DeliveryInput,
  DismissalType,
  InningsView,
  MatchRecord,
  MatchStatus,
  MatchView,
  Player,
  PublicMatch,
  Rules,
  Signal,
  StoredEvent,
  TeamSide,
} from "./types";

export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineError";
  }
}

export function defaultRules(partial?: Partial<Rules>): Rules {
  const squadSize = partial?.squadSize ?? 11;
  const lastBatterStands = partial?.lastBatterStands ?? false;
  return {
    ballsPerOver: partial?.ballsPerOver ?? 6,
    oversPerInnings: partial?.oversPerInnings ?? 10,
    squadSize,
    maxWickets: partial?.maxWickets ?? (lastBatterStands ? squadSize : Math.max(1, squadSize - 1)),
    wideRuns: partial?.wideRuns ?? 1,
    noBallRuns: partial?.noBallRuns ?? 1,
    freeHit: partial?.freeHit ?? true,
    lastBatterStands,
    points: partial?.points ?? { win: 2, loss: 0, tie: 1, noResult: 1 },
  };
}

export function newId(prefix: string): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) {
    return prefix + cryptoApi.randomUUID().replace(/-/g, "").slice(0, 12);
  }
  return prefix + Math.random().toString(36).slice(2, 14);
}

function intIn(value: number, min: number, max: number, label: string) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new EngineError(`${label} must be a whole number from ${min} to ${max}`);
  }
}

export function emptyDelivery(partial?: Partial<DeliveryInput>): DeliveryInput {
  return {
    batRuns: partial?.batRuns ?? 0,
    boundary: partial?.boundary ?? null,
    extras: {
      wide: partial?.extras?.wide ?? 0,
      noBall: partial?.extras?.noBall ?? 0,
      bye: partial?.extras?.bye ?? 0,
      legBye: partial?.extras?.legBye ?? 0,
      penalty: partial?.extras?.penalty ?? 0,
    },
    dismissal: partial?.dismissal ?? null,
  };
}

const WICKET_LABEL: Record<DismissalType, string> = {
  BOWLED: "Bowled",
  CAUGHT: "Caught",
  LBW: "LBW",
  STUMPED: "Stumped",
  RUN_OUT: "Run out",
  HIT_WICKET: "Hit wicket",
  RETIRED: "Retired",
  OBSTRUCTING: "Obstructing the field",
};

export function describeDelivery(delivery: DeliveryInput, rules: Rules, batterName = "Batter"): {
  label: string;
  kind: BallChip["kind"];
  accessibleLabel: string;
  text: string;
} {
  const { wide, noBall, bye, legBye, penalty } = delivery.extras;
  let label = "0";
  let kind: BallChip["kind"] = "dot";
  let accessible = "Dot ball";

  if (wide > 0) {
    const extra = Math.max(0, wide - rules.wideRuns);
    label = extra > 0 ? `Wd+${extra}` : "Wd";
    kind = "wide";
    accessible = extra > 0 ? `Wide, ${plural(wide, "run")}` : "Wide";
  } else if (noBall > 0) {
    label = delivery.batRuns > 0 ? `Nb+${delivery.batRuns}` : "Nb";
    kind = delivery.boundary === "SIX" ? "six" : delivery.boundary === "FOUR" ? "four" : "noball";
    accessible =
      delivery.batRuns > 0
        ? `No-ball, ${plural(delivery.batRuns, "run")}${delivery.boundary === "FOUR" ? ", boundary" : delivery.boundary === "SIX" ? ", six" : ""}`
        : "No-ball";
  } else if (bye > 0) {
    label = `B${bye}`;
    kind = "bye";
    accessible = plural(bye, "bye");
  } else if (legBye > 0) {
    label = `LB${legBye}`;
    kind = "legbye";
    accessible = plural(legBye, "leg bye");
  } else if (penalty > 0 && delivery.batRuns === 0) {
    label = `P${penalty}`;
    kind = "penalty";
    accessible = `Penalty, ${plural(penalty, "run")}`;
  } else if (delivery.boundary === "FOUR") {
    label = "4";
    kind = "four";
    accessible = `Four, boundary, ${batterName}`;
  } else if (delivery.boundary === "SIX") {
    label = "6";
    kind = "six";
    accessible = `Six, ${batterName}`;
  } else if (delivery.batRuns === 0) {
    label = "0";
    kind = "dot";
    accessible = "Dot ball";
  } else {
    label = String(delivery.batRuns);
    kind = "run";
    accessible = `${plural(delivery.batRuns, "run")}, ${batterName}`;
  }

  if (delivery.dismissal) {
    const how = WICKET_LABEL[delivery.dismissal.type];
    if (wide > 0) label = "WdW";
    else if (noBall > 0) label = delivery.batRuns > 0 ? `Nb+${delivery.batRuns}W` : "NbW";
    else if (delivery.batRuns > 0) label = `${delivery.batRuns}W`;
    else if (bye > 0) label = `B${bye}W`;
    else label = "W";
    kind = "wicket";
    accessible = `Wicket, ${how}, ${batterName}`;
  }

  return { label, kind, accessibleLabel: accessible, text: accessible };
}

interface WorkingBatter {
  playerId: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  status: BatterFigure["status"];
  dismissal?: string;
}

interface WorkingBowler {
  playerId: string;
  legalBalls: number;
  maidens: number;
  runs: number;
  wickets: number;
  wides: number;
  noBalls: number;
}

interface WorkingInnings {
  number: number;
  batting: TeamSide;
  bowling: TeamSide;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: { wide: number; noBall: number; bye: number; legBye: number; penalty: number };
  batters: Map<string, WorkingBatter>;
  bowlers: Map<string, WorkingBowler>;
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  fallOfWickets: { score: string; playerId: string; over: string }[];
  closed: boolean;
  target: number | null;
  partial: boolean;
  partnershipRuns: number;
  partnershipBalls: number;
  chips: BallChip[];
  overBowlerId: string | null;
  overMixed: boolean;
  overRuns: number;
}

interface ReplayInternal extends MatchView {
  closeReason: string;
  shouldFinishMatch: boolean;
  projectedWinner: TeamSide | "TIE" | "NO_RESULT";
  projectedMargin: string;
  targetReached: boolean;
}

function sideName(match: MatchRecord, side: TeamSide): string {
  return side === "A" ? match.teamA : match.teamB;
}

function playerName(match: MatchRecord, id: string | null): string {
  if (!id) return "Batter";
  return match.players.find((player) => player.id === id)?.name ?? "Batter";
}

function toBatter(match: MatchRecord, row: WorkingBatter, onStrike: boolean): BatterFigure {
  return {
    playerId: row.playerId,
    name: playerName(match, row.playerId),
    runs: row.runs,
    balls: row.balls,
    fours: row.fours,
    sixes: row.sixes,
    status: row.status,
    dismissal: row.dismissal,
    onStrike,
    strikeRate: strikeRate(row.runs, row.balls),
  };
}

function toBowler(match: MatchRecord, row: WorkingBowler, rules: Rules): BowlerFigure {
  return {
    playerId: row.playerId,
    name: playerName(match, row.playerId),
    legalBalls: row.legalBalls,
    maidens: row.maidens,
    runs: row.runs,
    wickets: row.wickets,
    wides: row.wides,
    noBalls: row.noBalls,
    economy: economy(row.runs, row.legalBalls, rules.ballsPerOver),
    line: bowlerLine(row.legalBalls, row.maidens, row.runs, row.wickets, rules.ballsPerOver),
  };
}

function presentInnings(match: MatchRecord, inn: WorkingInnings): InningsView {
  const extrasTotal =
    inn.extras.wide + inn.extras.noBall + inn.extras.bye + inn.extras.legBye + inn.extras.penalty;
  const batters = [...inn.batters.values()]
    .filter((row) => row.status !== "yet" || row.playerId === inn.strikerId || row.playerId === inn.nonStrikerId)
    .map((row) => toBatter(match, row, row.playerId === inn.strikerId && !inn.closed));
  const bowlerRows = [...inn.bowlers.values()];
  if (inn.bowlerId && !bowlerRows.some((row) => row.playerId === inn.bowlerId)) {
    bowlerRows.push({ playerId: inn.bowlerId, legalBalls: 0, maidens: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0 });
  }
  const bowlers = bowlerRows
    .filter((row) => row.legalBalls > 0 || row.wides > 0 || row.noBalls > 0 || row.playerId === inn.bowlerId)
    .map((row) => toBowler(match, row, match.rules));
  return {
    number: inn.number,
    batting: inn.batting,
    bowling: inn.bowling,
    battingName: sideName(match, inn.batting),
    bowlingName: sideName(match, inn.bowling),
    runs: inn.runs,
    wickets: inn.wickets,
    legalBalls: inn.legalBalls,
    oversDisplay: oversDisplay(inn.legalBalls, match.rules.ballsPerOver),
    extras: { ...inn.extras, total: extrasTotal },
    batters,
    bowlers,
    strikerId: inn.strikerId,
    nonStrikerId: inn.nonStrikerId,
    bowlerId: inn.bowlerId,
    fallOfWickets: inn.fallOfWickets.map((item) => ({
      score: item.score,
      name: playerName(match, item.playerId),
      over: item.over,
    })),
    closed: inn.closed,
    target: inn.target,
    partial: inn.partial,
    partnership: { runs: inn.partnershipRuns, balls: inn.partnershipBalls },
    balls: inn.chips,
  };
}

function nextYet(match: MatchRecord, inn: WorkingInnings): string | null {
  const ordered = match.players
    .filter((player) => player.team === inn.batting)
    .sort((a, b) => a.battingOrder - b.battingOrder);
  for (const player of ordered) {
    if (player.id === inn.strikerId || player.id === inn.nonStrikerId) continue;
    const row = inn.batters.get(player.id);
    if (!row || row.status === "yet") return player.id;
  }
  return null;
}

function ensureBatter(inn: WorkingInnings, playerId: string | null) {
  if (!playerId) return;
  if (!inn.batters.has(playerId)) {
    inn.batters.set(playerId, {
      playerId,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      status: "batting",
    });
  } else {
    const row = inn.batters.get(playerId)!;
    if (row.status === "yet") row.status = "batting";
  }
}

function strikeRuns(delivery: DeliveryInput, rules: Rules): number {
  if (delivery.extras.wide > 0) return Math.max(0, delivery.extras.wide - rules.wideRuns);
  return delivery.batRuns + delivery.extras.bye + delivery.extras.legBye;
}

function resultFromInnings(
  match: MatchRecord,
  innings: WorkingInnings[],
): { winner: TeamSide | "TIE" | "NO_RESULT"; text: string; margin: string } | null {
  if (innings.length < 2 || !innings[1].closed) return null;
  const first = innings[0];
  const second = innings[1];
  const chaseName = sideName(match, second.batting);
  const defendName = sideName(match, first.batting);
  if (second.runs > first.runs) {
    const wicketsLeft = Math.max(0, match.rules.maxWickets - second.wickets);
    const margin = `by ${plural(wicketsLeft, "wicket")}`;
    return { winner: second.batting, text: `${chaseName} won ${margin}`, margin };
  }
  if (second.runs === first.runs) {
    return { winner: "TIE", text: "Match tied", margin: "tie" };
  }
  const diff = first.runs - second.runs;
  const margin = `by ${plural(diff, "run")}`;
  return { winner: first.batting, text: `${defendName} won ${margin}`, margin };
}

export function replay(match: MatchRecord): ReplayInternal {
  const innings: WorkingInnings[] = [];
  let paused = false;
  let abandoned = false;
  let autoCloseSuppressed = false;
  let freeHit = false;
  let manualResult: MatchView["result"] = null;
  const ballsPerOver = match.rules.ballsPerOver;

  const current = () => innings[innings.length - 1] ?? null;

  const openInnings = (event: StoredEvent) => {
    const batting = event.batting ?? "A";
    const bowling: TeamSide = batting === "A" ? "B" : "A";
    const target = innings.length === 0 ? null : innings[0].runs + 1;
    const inn: WorkingInnings = {
      number: innings.length + 1,
      batting,
      bowling,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      extras: { wide: 0, noBall: 0, bye: 0, legBye: 0, penalty: 0 },
      batters: new Map(),
      bowlers: new Map(),
      strikerId: event.strikerId ?? null,
      nonStrikerId: event.nonStrikerId ?? null,
      bowlerId: event.bowlerId ?? null,
      fallOfWickets: [],
      closed: false,
      target,
      partial: false,
      partnershipRuns: 0,
      partnershipBalls: 0,
      chips: [],
      overBowlerId: null,
      overMixed: false,
      overRuns: 0,
    };
    ensureBatter(inn, inn.strikerId);
    ensureBatter(inn, inn.nonStrikerId);
    innings.push(inn);
    freeHit = false;
    autoCloseSuppressed = false;
    paused = false;
  };

  for (const event of match.events) {
    if (match.voided.includes(event.id)) continue;
    const inn = current();
    if (event.type === "START_INNINGS") {
      openInnings(event);
      continue;
    }
    if (event.type === "PAUSE") {
      paused = true;
      continue;
    }
    if (event.type === "RESUME") {
      paused = false;
      continue;
    }
    if (event.type === "ABANDON") {
      abandoned = true;
      if (inn) inn.closed = true;
      continue;
    }
    if (event.type === "REOPEN") {
      abandoned = false;
      paused = false;
      manualResult = null;
      autoCloseSuppressed = true;
      if (inn) inn.closed = false;
      continue;
    }
    if (event.type === "END_INNINGS") {
      if (inn) inn.closed = true;
      autoCloseSuppressed = false;
      paused = false;
      continue;
    }
    if (event.type === "FINALIZE") {
      if (inn) inn.closed = true;
      manualResult = {
        winner: event.winner ?? "NO_RESULT",
        text: finalizeText(match, event.winner ?? "NO_RESULT", event.margin),
        margin: event.margin ?? "",
      };
      continue;
    }
    if (!inn || inn.closed) continue;
    if (event.type === "SWAP_STRIKE") {
      const swap = inn.strikerId;
      inn.strikerId = inn.nonStrikerId;
      inn.nonStrikerId = swap;
      continue;
    }
    if (event.type === "SET_BATTER" && event.playerId && event.role) {
      const previous = event.role === "striker" ? inn.strikerId : inn.nonStrikerId;
      if (previous && previous !== event.playerId) {
        const row = inn.batters.get(previous);
        if (row && row.balls === 0 && row.runs === 0 && row.status === "batting") row.status = "yet";
      }
      if (event.role === "striker") inn.strikerId = event.playerId;
      else inn.nonStrikerId = event.playerId;
      ensureBatter(inn, event.playerId);
      continue;
    }
    if (event.type === "SET_BOWLER" && event.playerId) {
      inn.bowlerId = event.playerId;
      continue;
    }
    if (event.type === "SET_TARGET" && typeof event.target === "number") {
      inn.target = event.target;
      continue;
    }
    if (event.type === "ADJUST") {
      inn.runs = Math.max(0, inn.runs + (event.runsDelta ?? 0));
      inn.wickets = Math.max(0, inn.wickets + (event.wicketsDelta ?? 0));
      inn.partial = true;
      inn.partnershipRuns = Math.max(0, inn.partnershipRuns + (event.runsDelta ?? 0));
      continue;
    }
    if (event.type !== "DELIVERY" || !event.delivery) continue;

    const delivery = event.delivery;
    const strikerAtStart = inn.strikerId;
    const bowlerAtStart = inn.bowlerId;
    const legal =
      delivery.extras.wide === 0 &&
      delivery.extras.noBall === 0 &&
      delivery.dismissal?.type !== "RETIRED" &&
      !(delivery.extras.penalty > 0 && delivery.batRuns === 0 && !delivery.dismissal);
    const runs = teamRuns(delivery);
    const overIndex = Math.floor(inn.legalBalls / ballsPerOver);
    const described = describeDelivery(delivery, match.rules, playerName(match, strikerAtStart));

    inn.runs += runs;
    inn.extras.wide += delivery.extras.wide;
    inn.extras.noBall += delivery.extras.noBall;
    inn.extras.bye += delivery.extras.bye;
    inn.extras.legBye += delivery.extras.legBye;
    inn.extras.penalty += delivery.extras.penalty;
    inn.partnershipRuns += runs;

    if (strikerAtStart && delivery.extras.wide === 0 && delivery.dismissal?.type !== "RETIRED") {
      ensureBatter(inn, strikerAtStart);
      const batter = inn.batters.get(strikerAtStart)!;
      batter.runs += delivery.batRuns;
      batter.balls += 1;
      if (delivery.boundary === "FOUR" && delivery.batRuns === 4) batter.fours += 1;
      if (delivery.boundary === "SIX" && delivery.batRuns === 6) batter.sixes += 1;
    }

    if (bowlerAtStart) {
      if (!inn.bowlers.has(bowlerAtStart)) {
        inn.bowlers.set(bowlerAtStart, {
          playerId: bowlerAtStart,
          legalBalls: 0,
          maidens: 0,
          runs: 0,
          wickets: 0,
          wides: 0,
          noBalls: 0,
        });
      }
      const bowler = inn.bowlers.get(bowlerAtStart)!;
      const charged = delivery.batRuns + delivery.extras.wide + delivery.extras.noBall;
      bowler.runs += charged;
      if (delivery.extras.wide > 0) bowler.wides += delivery.extras.wide;
      if (delivery.extras.noBall > 0) bowler.noBalls += delivery.extras.noBall;
      if (legal) bowler.legalBalls += 1;
      if (
        delivery.dismissal &&
        ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"].includes(delivery.dismissal.type)
      ) {
        bowler.wickets += 1;
      }
      if (inn.overBowlerId && inn.overBowlerId !== bowlerAtStart) inn.overMixed = true;
      inn.overBowlerId = inn.overBowlerId ?? bowlerAtStart;
      inn.overRuns += charged;
    }

    if (legal) {
      inn.legalBalls += 1;
      inn.partnershipBalls += 1;
    }

    const afterOver = oversDisplay(inn.legalBalls, ballsPerOver);
    inn.chips.push({
      id: event.id,
      label: described.label,
      kind: described.kind,
      text: `${afterOver}  ${commentaryLine(delivery, playerName(match, delivery.dismissal?.playerId ?? strikerAtStart))}`,
      overIndex,
      accessibleLabel: described.accessibleLabel,
    });

    if (strikeRuns(delivery, match.rules) % 2 === 1) {
      const swap = inn.strikerId;
      inn.strikerId = inn.nonStrikerId;
      inn.nonStrikerId = swap;
    }

    if (delivery.dismissal && delivery.dismissal.type !== "RETIRED") {
      const outId = delivery.dismissal.playerId;
      ensureBatter(inn, outId);
      const outRow = inn.batters.get(outId);
      if (outRow) {
        outRow.status = "out";
        outRow.dismissal = WICKET_LABEL[delivery.dismissal.type];
      }
      inn.wickets += 1;
      inn.fallOfWickets.push({
        score: `${inn.runs}/${inn.wickets}`,
        playerId: outId,
        over: oversDisplay(inn.legalBalls, ballsPerOver),
      });
      inn.partnershipRuns = 0;
      inn.partnershipBalls = 0;
      const incoming = nextYet(match, inn);
      if (inn.strikerId === outId) inn.strikerId = incoming;
      else if (inn.nonStrikerId === outId) inn.nonStrikerId = incoming;
      if (!incoming && match.rules.lastBatterStands && inn.nonStrikerId && !inn.strikerId) {
        inn.strikerId = inn.nonStrikerId;
        inn.nonStrikerId = null;
      }
      ensureBatter(inn, inn.strikerId);
      ensureBatter(inn, inn.nonStrikerId);
    } else if (delivery.dismissal?.type === "RETIRED") {
      const outId = delivery.dismissal.playerId;
      ensureBatter(inn, outId);
      const outRow = inn.batters.get(outId);
      if (outRow) {
        outRow.status = "retired";
        outRow.dismissal = "Retired";
      }
      inn.wickets += 1;
      inn.partnershipRuns = 0;
      inn.partnershipBalls = 0;
      const incoming = nextYet(match, inn);
      if (inn.strikerId === outId) inn.strikerId = incoming;
      else if (inn.nonStrikerId === outId) inn.nonStrikerId = incoming;
      ensureBatter(inn, inn.strikerId);
      ensureBatter(inn, inn.nonStrikerId);
    }

    if (legal && inn.legalBalls % ballsPerOver === 0) {
      if (inn.strikerId && inn.nonStrikerId) {
        const swap = inn.strikerId;
        inn.strikerId = inn.nonStrikerId;
        inn.nonStrikerId = swap;
      }
      if (!inn.overMixed && inn.overRuns === 0 && inn.overBowlerId) {
        const bowler = inn.bowlers.get(inn.overBowlerId);
        if (bowler) bowler.maidens += 1;
      }
      inn.overBowlerId = null;
      inn.overMixed = false;
      inn.overRuns = 0;
    }

    if (delivery.extras.noBall > 0 && match.rules.freeHit) freeHit = true;
    else if (!(delivery.extras.wide > 0 && freeHit)) freeHit = false;
  }

  const views = innings.map((inn) => presentInnings(match, inn));
  const active = innings[innings.length - 1] ?? null;
  const activeView = views[views.length - 1] ?? null;
  const quota = match.rules.oversPerInnings > 0 ? match.rules.oversPerInnings * ballsPerOver : null;
  const targetReached = Boolean(active && active.target !== null && active.runs >= active.target);
  const oversDone = Boolean(active && quota !== null && active.legalBalls >= quota);
  const allOut = Boolean(
    active &&
      (active.wickets >= match.rules.maxWickets ||
        (!match.rules.lastBatterStands && !active.strikerId) ||
        (!active.strikerId && !active.nonStrikerId)),
  );
  const shouldClose = Boolean(active && !active.closed && (targetReached || (!autoCloseSuppressed && (oversDone || allOut))));
  let closeReason = "";
  if (targetReached) closeReason = "target reached";
  else if (allOut) closeReason = "all out";
  else if (oversDone) closeReason = "overs complete";

  let status: MatchStatus = "DRAFT";
  if (abandoned) status = "ABANDONED";
  else if (!active) status = "DRAFT";
  else if (manualResult) status = "COMPLETED";
  else if (!active.closed && paused) status = "PAUSED";
  else if (!active.closed) status = "LIVE";
  else if (innings.length === 1) status = "INNINGS_BREAK";
  else status = "COMPLETED";

  const computed = !manualResult && active && active.closed && innings.length >= 2 ? resultFromInnings(match, innings) : null;
  const result = manualResult ?? computed;
  if (abandoned) {
    status = "ABANDONED";
  }

  const thisOverIndex =
    active && (active.legalBalls % ballsPerOver !== 0 || active.legalBalls === 0)
      ? Math.floor(active.legalBalls / ballsPerOver)
      : Math.max(0, Math.floor((active?.legalBalls ?? 0) / ballsPerOver) - (active && active.legalBalls > 0 ? 1 : 0));
  const allBalls = active?.chips ?? [];
  const striker = activeView?.batters.find((batter) => batter.playerId === activeView.strikerId) ?? null;
  const nonStriker = activeView?.batters.find((batter) => batter.playerId === activeView.nonStrikerId) ?? null;
  const bowler = activeView?.bowlers.find((item) => item.playerId === activeView.bowlerId) ?? null;
  const chase =
    activeView && activeView.target !== null && !result
      ? {
          target: activeView.target,
          need: Math.max(0, activeView.target - activeView.runs),
          ballsLeft: quota === null ? null : Math.max(0, quota - activeView.legalBalls),
          requiredRate:
            quota === null || quota - activeView.legalBalls <= 0
              ? null
              : (Math.max(0, activeView.target - activeView.runs) * ballsPerOver) /
                Math.max(1, quota - activeView.legalBalls),
        }
      : null;

  const projected = resultFromScores(match, innings, targetReached);

  return {
    status: result && status !== "ABANDONED" && innings.length >= 2 ? "COMPLETED" : status,
    innings: views,
    current: activeView,
    score: {
      runs: activeView?.runs ?? 0,
      wickets: activeView?.wickets ?? 0,
      legalBalls: activeView?.legalBalls ?? 0,
      oversDisplay: activeView?.oversDisplay ?? "0.0",
    },
    crr: activeView ? runRate(activeView.runs, activeView.legalBalls, ballsPerOver) : null,
    chase,
    striker,
    nonStriker,
    bowler,
    thisOver: allBalls.filter((chip) => chip.overIndex === thisOverIndex),
    recentBalls: allBalls.slice(-12),
    allBalls,
    commentary: [...allBalls].reverse().slice(0, 40).map((chip) => ({ id: chip.id, text: chip.text })),
    result,
    freeHit,
    promptBowler: Boolean(
      active &&
        !active.closed &&
        active.legalBalls > 0 &&
        active.legalBalls % ballsPerOver === 0 &&
        status === "LIVE",
    ),
    autoCloseSuppressed,
    battingTeamName: activeView?.battingName ?? match.teamA,
    bowlingTeamName: activeView?.bowlingName ?? match.teamB,
    partial: views.some((item) => item.partial),
    closeReason,
    shouldFinishMatch: Boolean(shouldClose && innings.length >= 2),
    projectedWinner: projected.winner,
    projectedMargin: projected.margin,
    targetReached,
  };
}

function resultFromScores(
  match: MatchRecord,
  innings: WorkingInnings[],
  targetReached: boolean,
): { winner: TeamSide | "TIE" | "NO_RESULT"; margin: string } {
  if (innings.length < 2) return { winner: "NO_RESULT", margin: "" };
  const first = innings[0];
  const second = innings[1];
  if (targetReached || second.runs > first.runs) {
    const wicketsLeft = Math.max(0, match.rules.maxWickets - second.wickets);
    return { winner: second.batting, margin: `by ${plural(wicketsLeft, "wicket")}` };
  }
  if (second.runs === first.runs) return { winner: "TIE", margin: "tie" };
  return { winner: first.batting, margin: `by ${plural(first.runs - second.runs, "run")}` };
}

function finalizeText(match: MatchRecord, winner: TeamSide | "TIE" | "NO_RESULT", margin?: string): string {
  if (winner === "TIE") return "Match tied";
  if (winner === "NO_RESULT") return "No result";
  const name = sideName(match, winner);
  return margin ? `${name} won ${margin}` : `${name} won`;
}

function commentaryLine(delivery: DeliveryInput, name: string): string {
  const how = delivery.dismissal ? WICKET_LABEL[delivery.dismissal.type] : "";
  if (delivery.dismissal && delivery.extras.wide > 0) return `Wicket, wide — ${how} ${name}`;
  if (delivery.dismissal && delivery.extras.noBall > 0) return `Wicket, no-ball — ${how} ${name}`;
  if (delivery.dismissal) return `Wicket — ${how} ${name}`;
  if (delivery.boundary === "FOUR" && delivery.batRuns === 4) {
    return delivery.extras.noBall > 0 ? `No-ball FOUR — ${name}` : `FOUR — ${name}`;
  }
  if (delivery.boundary === "SIX" && delivery.batRuns === 6) {
    return delivery.extras.noBall > 0 ? `No-ball SIX — ${name}` : `SIX — ${name}`;
  }
  if (delivery.extras.wide > 0) return delivery.extras.wide > 1 ? `Wide, ${plural(delivery.extras.wide, "run")}` : "Wide";
  if (delivery.extras.noBall > 0 && delivery.batRuns > 0) return `No-ball, ${plural(delivery.batRuns, "run")} — ${name}`;
  if (delivery.extras.noBall > 0) return "No-ball";
  if (delivery.extras.bye > 0) return plural(delivery.extras.bye, "bye");
  if (delivery.extras.legBye > 0) return plural(delivery.extras.legBye, "leg bye");
  if (delivery.extras.penalty > 0 && delivery.batRuns === 0) return `Penalty ${plural(delivery.extras.penalty, "run")}`;
  if (delivery.batRuns === 0) return "Dot ball";
  return `${plural(delivery.batRuns, "run")} — ${name}`;
}

function assertLive(view: ReplayInternal) {
  if (view.status !== "LIVE") throw new EngineError("Scoring is paused or not started");
  if (!view.current || view.current.closed) throw new EngineError("Start an innings before scoring");
}

function validateDelivery(match: MatchRecord, view: ReplayInternal, delivery: DeliveryInput) {
  if (!delivery?.extras) throw new EngineError("That ball is incomplete");
  assertLive(view);
  const inn = view.current!;
  intIn(delivery.batRuns, 0, 12, "Runs");
  intIn(delivery.extras.wide, 0, 12, "Wides");
  intIn(delivery.extras.noBall, 0, 8, "No-balls");
  intIn(delivery.extras.bye, 0, 12, "Byes");
  intIn(delivery.extras.legBye, 0, 12, "Leg byes");
  intIn(delivery.extras.penalty, 0, 12, "Penalty");
  const { wide, noBall, bye, legBye } = delivery.extras;
  if (wide > 0 && noBall > 0) throw new EngineError("A ball cannot be a wide and a no-ball");
  if (bye > 0 && legBye > 0) throw new EngineError("Choose byes or leg byes");
  if (delivery.batRuns > 0 && (bye > 0 || legBye > 0)) throw new EngineError("Bat runs and byes cannot be on the same ball");
  if (wide > 0 && delivery.batRuns > 0) throw new EngineError("Wides are not bat runs");
  if (delivery.boundary === "FOUR" && !(delivery.batRuns === 4 || (delivery.batRuns === 0 && bye + legBye === 4))) {
    throw new EngineError("A boundary four needs exactly 4 runs");
  }
  if (delivery.boundary === "SIX" && !(delivery.batRuns === 6 || (delivery.batRuns === 0 && bye + legBye === 6))) {
    throw new EngineError("A six needs exactly 6 runs");
  }
  if (!inn.strikerId) throw new EngineError("Select a striker");
  if (!inn.bowlerId) throw new EngineError("Select a bowler");
  if (view.freeHit && delivery.dismissal && !["RUN_OUT", "OBSTRUCTING"].includes(delivery.dismissal.type)) {
    throw new EngineError("Only a run out is allowed on a free hit");
  }
  if (!delivery.dismissal) return;
  const type = delivery.dismissal.type;
  const dismissed = delivery.dismissal.playerId;
  if (dismissed !== inn.strikerId && dismissed !== inn.nonStrikerId) {
    throw new EngineError("Dismissed player is not at the crease");
  }
  const illegal = wide > 0 || noBall > 0;
  if (["BOWLED", "CAUGHT", "LBW", "HIT_WICKET"].includes(type) && illegal) {
    throw new EngineError("That wicket is not out off a wide or no-ball");
  }
  if (type === "STUMPED" && noBall > 0) throw new EngineError("Stumped is not out off a no-ball");
  if (["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"].includes(type)) {
    if (dismissed !== inn.strikerId) throw new EngineError("That dismissal is the striker");
    if (delivery.batRuns + bye + legBye > 0) throw new EngineError("That dismissal cannot include completed runs");
    if (wide > match.rules.wideRuns) throw new EngineError("That dismissal cannot include extra runs");
  }
}

function teamPlayers(match: MatchRecord, team: TeamSide): Player[] {
  return match.players.filter((player) => player.team === team).sort((a, b) => a.battingOrder - b.battingOrder);
}

function addPlayer(match: MatchRecord, team: TeamSide, name: string): Player {
  const order = teamPlayers(match, team).length + 1;
  const player: Player = { id: newId("p_"), name: name.trim(), team, battingOrder: order };
  match.players.push(player);
  return player;
}

function ensureSquad(match: MatchRecord, team: TeamSide) {
  const existing = teamPlayers(match, team);
  for (let index = existing.length; index < match.rules.squadSize; index += 1) {
    addPlayer(match, team, `Player ${index + 1}`);
  }
}

function pickBowler(match: MatchRecord, bowling: TeamSide, preferred?: string): string {
  if (preferred && match.players.some((player) => player.id === preferred && player.team === bowling)) return preferred;
  const squad = teamPlayers(match, bowling);
  return squad[0]?.id ?? addPlayer(match, bowling, "Bowler").id;
}

function limitsHit(match: MatchRecord, view: ReplayInternal): boolean {
  const inn = view.current;
  if (!inn) return false;
  const quota = match.rules.oversPerInnings > 0 ? match.rules.oversPerInnings * match.rules.ballsPerOver : null;
  const oversDone = quota !== null && inn.legalBalls >= quota;
  const allOut = inn.wickets >= match.rules.maxWickets || (!inn.strikerId && !match.rules.lastBatterStands);
  const target = inn.target !== null && inn.runs >= inn.target;
  if (target) return true;
  if (view.autoCloseSuppressed) return false;
  return oversDone || allOut;
}

function appendAutoClose(match: MatchRecord, causeId: string, view: ReplayInternal) {
  const inn = view.current;
  if (!inn || inn.closed || !limitsHit(match, view)) return;
  const target = inn.target !== null && inn.runs >= inn.target;
  match.events.push({
    id: newId("e_"),
    type: "END_INNINGS",
    reason: view.closeReason || (target ? "target reached" : "innings complete"),
    auto: true,
    causeId,
  });
  if (view.innings.length >= 2) {
    const projected = resultFromCurrent(match, view, target);
    match.events.push({
      id: newId("e_"),
      type: "FINALIZE",
      winner: projected.winner,
      margin: projected.margin,
      auto: true,
      causeId,
    });
  }
}

function resultFromCurrent(
  match: MatchRecord,
  view: ReplayInternal,
  targetReached: boolean,
): { winner: TeamSide | "TIE" | "NO_RESULT"; margin: string } {
  const first = view.innings[0];
  const second = view.current;
  if (!first || !second) return { winner: "NO_RESULT", margin: "" };
  if (targetReached || second.runs > first.runs) {
    return {
      winner: second.batting,
      margin: `by ${plural(Math.max(0, match.rules.maxWickets - second.wickets), "wicket")}`,
    };
  }
  if (second.runs === first.runs) return { winner: "TIE", margin: "tie" };
  return { winner: first.batting, margin: `by ${plural(first.runs - second.runs, "run")}` };
}

function signalForDelivery(match: MatchRecord, eventId: string, before: ReplayInternal, afterBall: MatchRecord, delivery: DeliveryInput): Signal {
  const described = describeDelivery(delivery, match.rules, before.striker?.name ?? "Batter");
  let celebration: Signal["celebration"] = "NONE";
  if (delivery.dismissal) celebration = "WICKET";
  else if (delivery.boundary === "SIX") celebration = "SIX";
  else if (delivery.boundary === "FOUR") celebration = "FOUR";
  else if (delivery.extras.wide > 0) celebration = "WIDE";
  else if (delivery.extras.noBall > 0) celebration = "NO_BALL";
  let milestone: Signal["milestone"] = null;
  const after = replay(afterBall);
  const id = before.striker?.playerId;
  if (id) {
    const prev = before.striker?.runs ?? 0;
    const next = after.innings[after.innings.length - 1]?.batters.find((batter) => batter.playerId === id)?.runs ?? prev;
    if (prev < 100 && next >= 100) milestone = 100;
    else if (prev < 50 && next >= 50) milestone = 50;
  }
  return {
    eventId,
    celebration: milestone && celebration === "NONE" ? "MILESTONE" : celebration,
    chip: described.label,
    milestone,
    label: described.accessibleLabel,
  };
}

function cloneMatch(match: MatchRecord): MatchRecord {
  if (typeof structuredClone === "function") return structuredClone(match);
  return JSON.parse(JSON.stringify(match)) as MatchRecord;
}

export function reduce(match: MatchRecord, command: Command): MatchRecord {
  const next = cloneMatch(match);
  const before = replay(next);

  const push = (event: StoredEvent) => {
    next.events.push(event);
  };

  switch (command.type) {
    case "START_INNINGS": {
      if (before.status === "LIVE" || before.status === "PAUSED") {
        throw new EngineError("An innings is already in progress");
      }
      if (before.status === "COMPLETED" || before.status === "ABANDONED" || before.status === "CANCELLED") {
        throw new EngineError("Reopen the match before starting again");
      }
      if (before.innings.length >= 2) throw new EngineError("This match already has two innings");
      const batting = command.batting;
      const bowling: TeamSide = batting === "A" ? "B" : "A";
      ensureSquad(next, batting);
      ensureSquad(next, bowling);
      const squad = teamPlayers(next, batting);
      const strikerId = command.strikerId ?? squad[0]?.id;
      const nonStrikerId = command.nonStrikerId ?? squad.find((player) => player.id !== strikerId)?.id;
      if (!strikerId || !nonStrikerId) throw new EngineError("Two batters are required");
      const bowlerId = pickBowler(next, bowling, command.bowlerId);
      push({
        id: newId("e_"),
        type: "START_INNINGS",
        batting,
        strikerId,
        nonStrikerId,
        bowlerId,
      });
      next.lastSignal = null;
      break;
    }
    case "RECORD_DELIVERY": {
      validateDelivery(next, before, command.delivery);
      const id = newId("e_");
      push({ id, type: "DELIVERY", delivery: command.delivery });
      const mid = replay(next);
      next.lastSignal = signalForDelivery(next, id, before, next, command.delivery);
      appendAutoClose(next, id, mid);
      break;
    }
    case "CORRECT_DELIVERY": {
      const target = next.events.find((event) => event.id === command.targetEventId && event.type === "DELIVERY");
      if (!target || next.voided.includes(target.id)) throw new EngineError("That ball cannot be edited");
      validateShape(next, command.delivery);
      next.voided.push(target.id);
      for (const event of next.events) {
        if (event.causeId === target.id && !next.voided.includes(event.id)) next.voided.push(event.id);
      }
      const id = newId("e_");
      const index = next.events.findIndex((event) => event.id === target.id);
      next.events.splice(index + 1, 0, { id, type: "DELIVERY", delivery: command.delivery, corrects: target.id });
      const mid = replay(next);
      next.lastSignal = {
        eventId: id,
        celebration: "CORRECTION",
        chip: "Edited",
        milestone: null,
        label: "Score corrected",
      };
      appendAutoClose(next, id, mid);
      break;
    }
    case "UNDO": {
      const undoable = [...next.events].reverse().find((event) => !event.auto && !next.voided.includes(event.id));
      if (!undoable) throw new EngineError("Nothing to undo");
      next.voided.push(undoable.id);
      for (const event of next.events) {
        if (event.causeId === undoable.id) next.voided.push(event.id);
      }
      next.lastSignal = {
        eventId: newId("e_"),
        celebration: "CORRECTION",
        chip: "Edited",
        milestone: null,
        label: "Score corrected",
      };
      break;
    }
    case "SWAP_STRIKE": {
      assertLive(before);
      push({ id: newId("e_"), type: "SWAP_STRIKE" });
      break;
    }
    case "SELECT_BATTER": {
      if (!before.current || before.current.closed) throw new EngineError("No innings in progress");
      const player = next.players.find((item) => item.id === command.playerId);
      if (!player || player.team !== before.current.batting) throw new EngineError("Choose a batter from the batting side");
      push({ id: newId("e_"), type: "SET_BATTER", role: command.role, playerId: command.playerId });
      break;
    }
    case "SELECT_BOWLER": {
      if (!before.current || before.current.closed) throw new EngineError("No innings in progress");
      let playerId = command.playerId;
      const name = command.name?.trim();
      if (!playerId && name) {
        const bowling = before.current.bowling;
        const existing = teamPlayers(next, bowling).find((player) => player.name.toLowerCase() === name.toLowerCase());
        if (existing) playerId = existing.id;
        else {
          const unused = teamPlayers(next, bowling).find((player) => /^Player \d+$/.test(player.name) && player.id !== before.current?.bowlerId);
          if (unused) {
            unused.name = name;
            playerId = unused.id;
          } else {
            playerId = addPlayer(next, bowling, name).id;
          }
        }
      }
      if (!playerId) throw new EngineError("Choose a bowler");
      const bowler = next.players.find((player) => player.id === playerId);
      if (!bowler || bowler.team !== before.current.bowling) throw new EngineError("Bowler must be on the bowling side");
      push({ id: newId("e_"), type: "SET_BOWLER", playerId });
      break;
    }
    case "RENAME_PLAYER": {
      const player = next.players.find((item) => item.id === command.playerId);
      if (!player) throw new EngineError("Player not found");
      const name = command.name.trim();
      if (name.length < 1 || name.length > 40) throw new EngineError("Enter a name up to 40 characters");
      player.name = name;
      break;
    }
    case "END_INNINGS": {
      if (!before.current || before.current.closed) throw new EngineError("No innings to end");
      if (before.status !== "LIVE" && before.status !== "PAUSED") throw new EngineError("Innings is not active");
      const id = newId("e_");
      push({ id, type: "END_INNINGS", reason: command.reason?.trim() || "Ended by scorer" });
      if (before.innings.length >= 2) {
        const projected = resultFromCurrent(next, before, false);
        push({
          id: newId("e_"),
          type: "FINALIZE",
          winner: projected.winner,
          margin: projected.margin,
          auto: true,
          causeId: id,
        });
      }
      next.lastSignal = {
        eventId: id,
        celebration: before.innings.length >= 2 ? "RESULT" : "NONE",
        chip: "",
        milestone: null,
        label: before.innings.length >= 2 ? "Match complete" : "Innings break",
      };
      break;
    }
    case "MANUAL_SCORE_ADJUSTMENT": {
      if (!before.current || before.current.closed) throw new EngineError("No innings in progress");
      if (!command.reason.trim()) throw new EngineError("A reason is required");
      intIn(command.runsDelta, -200, 200, "Run adjustment");
      intIn(command.wicketsDelta, -10, 10, "Wicket adjustment");
      const id = newId("e_");
      push({
        id,
        type: "ADJUST",
        runsDelta: command.runsDelta,
        wicketsDelta: command.wicketsDelta,
        reason: command.reason.trim(),
      });
      const mid = replay(next);
      next.lastSignal = {
        eventId: id,
        celebration: "CORRECTION",
        chip: "Edited",
        milestone: null,
        label: "Score corrected",
      };
      appendAutoClose(next, id, mid);
      break;
    }
    case "SET_TARGET": {
      if (!before.current) throw new EngineError("Start the chase before setting a target");
      if (!command.reason.trim()) throw new EngineError("A reason is required");
      intIn(command.target, 1, 2000, "Target");
      push({ id: newId("e_"), type: "SET_TARGET", target: command.target, reason: command.reason.trim() });
      break;
    }
    case "FINALIZE_RESULT": {
      if (!command.reason?.trim()) throw new EngineError("A reason is required");
      const id = newId("e_");
      if (before.current && !before.current.closed) {
        push({ id, type: "END_INNINGS", reason: command.reason.trim() });
      }
      push({
        id: newId("e_"),
        type: "FINALIZE",
        winner: command.winner,
        margin: command.winner === "TIE" ? "tie" : command.winner === "NO_RESULT" ? "no result" : "by official result",
        reason: command.reason.trim(),
        causeId: before.current && !before.current.closed ? id : undefined,
      });
      next.lastSignal = {
        eventId: id,
        celebration: "RESULT",
        chip: "",
        milestone: null,
        label: "Result updated",
      };
      break;
    }
    case "PAUSE": {
      if (before.status !== "LIVE") throw new EngineError("Only a live innings can be paused");
      push({ id: newId("e_"), type: "PAUSE", reason: command.reason?.trim() });
      break;
    }
    case "RESUME": {
      if (before.status !== "PAUSED") throw new EngineError("The match is not paused");
      push({ id: newId("e_"), type: "RESUME" });
      break;
    }
    case "REOPEN": {
      if (!command.reason.trim()) throw new EngineError("A reason is required");
      if (before.status !== "COMPLETED" && before.status !== "ABANDONED") {
        throw new EngineError("Only a completed or abandoned match can be reopened");
      }
      push({ id: newId("e_"), type: "REOPEN", reason: command.reason.trim() });
      break;
    }
    case "ABANDON": {
      if (!command.reason.trim()) throw new EngineError("A reason is required");
      push({ id: newId("e_"), type: "ABANDON", reason: command.reason.trim() });
      next.lastSignal = {
        eventId: newId("e_"),
        celebration: "RESULT",
        chip: "",
        milestone: null,
        label: "No result",
      };
      break;
    }
    default:
      throw new EngineError("Unknown scoring action");
  }

  const after = replay(next);
  next.status = after.status;
  next.version = match.version + 1;
  next.updatedAt = new Date().toISOString();
  return next;
}

function validateShape(match: MatchRecord, delivery: DeliveryInput) {
  if (!delivery?.extras) throw new EngineError("That ball is incomplete");
  intIn(delivery.batRuns, 0, 12, "Runs");
  intIn(delivery.extras.wide, 0, 12, "Wides");
  intIn(delivery.extras.noBall, 0, 8, "No-balls");
  intIn(delivery.extras.bye, 0, 12, "Byes");
  intIn(delivery.extras.legBye, 0, 12, "Leg byes");
  intIn(delivery.extras.penalty, 0, 12, "Penalty");
  if (delivery.extras.wide > 0 && delivery.extras.noBall > 0) throw new EngineError("A ball cannot be a wide and a no-ball");
  if (delivery.dismissal) {
    const known = match.players.some((player) => player.id === delivery.dismissal?.playerId);
    if (!known) throw new EngineError("Dismissed player was not found");
  }
}

export function createMatchRecord(input: {
  id: string;
  publicId: string;
  scorerKey: string;
  teamA: string;
  teamB: string;
  title?: string;
  venue?: string;
  rules?: Partial<Rules>;
  playersA?: string[];
  playersB?: string[];
  tossWinner?: TeamSide | null;
  tossDecision?: "bat" | "bowl" | null;
  tournamentId?: string | null;
}): MatchRecord {
  const rules = defaultRules(input.rules);
  const now = new Date().toISOString();
  const players: Player[] = [];
  const pushNames = (names: string[] | undefined, team: TeamSide) => {
    const clean = (names ?? []).map((name) => name.trim()).filter(Boolean).slice(0, rules.squadSize);
    clean.forEach((name, index) => {
      players.push({ id: newId("p_"), name, team, battingOrder: index + 1 });
    });
    for (let index = clean.length; index < rules.squadSize; index += 1) {
      players.push({ id: newId("p_"), name: `Player ${index + 1}`, team, battingOrder: index + 1 });
    }
  };
  pushNames(input.playersA, "A");
  pushNames(input.playersB, "B");
  const teamA = input.teamA.trim();
  const teamB = input.teamB.trim();
  return {
    id: input.id,
    publicId: input.publicId,
    previousPublicIds: [],
    scorerKey: input.scorerKey,
    title: (input.title ?? `${teamA} vs ${teamB}`).trim(),
    teamA,
    teamB,
    venue: input.venue?.trim() ?? "",
    tossWinner: input.tossWinner ?? null,
    tossDecision: input.tossDecision ?? null,
    rules,
    players,
    events: [],
    voided: [],
    version: 0,
    visibility: "PRIVATE",
    tournamentId: input.tournamentId ?? null,
    status: "DRAFT",
    lastSignal: null,
    receipts: {},
    audit: [],
    createdAt: now,
    updatedAt: now,
    archived: false,
  };
}

export function toPublic(match: MatchRecord): PublicMatch {
  const view = replay(match);
  return {
    publicId: match.publicId,
    version: match.version,
    title: match.title,
    teamA: match.teamA,
    teamB: match.teamB,
    venue: match.venue,
    status: view.status,
    rules: {
      ballsPerOver: match.rules.ballsPerOver,
      oversPerInnings: match.rules.oversPerInnings,
      wideRuns: match.rules.wideRuns,
      noBallRuns: match.rules.noBallRuns,
      freeHit: match.rules.freeHit,
    },
    toss: tossText(match),
    inningsNumber: view.current?.number ?? 0,
    battingTeamName: view.battingTeamName,
    bowlingTeamName: view.bowlingTeamName,
    score: view.score,
    crr: view.crr,
    chase: view.chase,
    striker: view.striker,
    nonStriker: view.nonStriker,
    bowler: view.bowler,
    thisOver: view.thisOver,
    recentBalls: view.recentBalls,
    commentary: view.commentary,
    innings: view.innings,
    result: view.result,
    lastSignal: match.lastSignal,
    updatedAt: match.updatedAt,
    partial: view.partial,
    freeHit: view.freeHit,
  };
}

export function tossText(match: MatchRecord): string | null {
  if (!match.tossWinner || !match.tossDecision) return null;
  const name = sideName(match, match.tossWinner);
  return `${name} won the toss and chose to ${match.tossDecision}`;
}

export function hashCommand(command: Command): string {
  return JSON.stringify(command);
}

export function scorerCommands(): Command["type"][] {
  return [
    "START_INNINGS",
    "RECORD_DELIVERY",
    "UNDO",
    "SWAP_STRIKE",
    "SELECT_BATTER",
    "SELECT_BOWLER",
    "RENAME_PLAYER",
    "END_INNINGS",
    "PAUSE",
    "RESUME",
    "CORRECT_DELIVERY",
  ];
}

export function isPlaceholder(name: string): boolean {
  return /^Player \d+$/.test(name);
}

export function formatRateLabel(value: number | null): string {
  return formatRate(value);
}
